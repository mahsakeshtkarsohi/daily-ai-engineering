(function (root) {
  'use strict';

  const indexURL = 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/';
  const workerURL = root?.document.currentScript?.src;

  function buildRunnerScript(userCode, testCode) {
    const sources = JSON.stringify(JSON.stringify([userCode, testCode]));
    return `
async def _quiz_run():
    import contextlib, inspect, io, json, sys, traceback, types
    solution, tests = json.loads(${sources})
    stdout, stderr = io.StringIO(), io.StringIO()
    error = ''
    passed = False
    module = types.ModuleType('__main__')
    ns = module.__dict__
    previous_main = sys.modules.get('__main__')
    sys.modules['__main__'] = module
    try:
        with contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
            exec(compile(solution, '<solution>', 'exec', dont_inherit=True), ns)
            exec(compile(tests, '<tests>', 'exec', dont_inherit=True), ns)
            if inspect.iscoroutinefunction(ns.get('_run_tests')):
                await ns['_run_tests']()
        passed = True
    except BaseException as exc:
        # Skip the harness frame; keep the submitted/test line numbers.
        error = ''.join(traceback.format_exception(type(exc), exc, exc.__traceback__.tb_next)).strip()
    finally:
        if previous_main is None:
            sys.modules.pop('__main__', None)
        else:
            sys.modules['__main__'] = previous_main
    return json.dumps(dict(passed=passed, stdout=stdout.getvalue(), stderr=stderr.getvalue(),
                           error=error, summary='All tests passed.' if passed else 'Tests did not pass.'))

await _quiz_run()
`;
  }

  // Keep Python off the page thread so a looping submission can be timed out.
  function startWorker(indexURL, buildRunnerScript) {
    let runtime;
    const loaded = new Set();
    self.onmessage = async ({ data }) => {
      try {
        if (data.type === 'prepare') {
          if (!runtime) {
            self.importScripts(`${indexURL}pyodide.js`);
            runtime = await self.loadPyodide({ indexURL });
          }
          const missing = [...new Set(data.packages)].filter(name => !loaded.has(name));
          if (missing.length) {
            await runtime.loadPackage(missing, { errorCallback: message => { throw new Error(message); } });
            missing.forEach(name => loaded.add(name));
          }
          self.postMessage({ result: true });
        } else {
          const scope = runtime.toPy({});
          try {
            const result = await runtime.runPythonAsync(buildRunnerScript(data.code, data.tests), { globals: scope });
            self.postMessage({ result: JSON.parse(result) });
          } finally {
            scope.destroy();
          }
        }
      } catch (error) {
        self.postMessage({ error: error.message || String(error) });
      }
    };
  }

  if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
    startWorker(indexURL, buildRunnerScript);
    return;
  }

  let worker;
  let status = 'idle';
  let queue = Promise.resolve();
  let blobURL = null;

  // A file:// preview runs the worker from a blob URL. Release it once the worker is
  // running, failing, or being replaced instead of right after construction, which
  // races worker startup in some engines.
  function releaseBlob() {
    if (!blobURL) return;
    root.URL.revokeObjectURL(blobURL);
    blobURL = null;
  }

  function createWorker() {
    if (root.location.protocol !== 'file:') return new root.Worker(workerURL);
    // Local previews cannot start a worker directly from another file URL.
    // Use the same trusted worker code in a blob, never the learner's source.
    const source = `(${startWorker.toString()})(${JSON.stringify(indexURL)}, ${buildRunnerScript.toString()});`;
    releaseBlob();
    blobURL = root.URL.createObjectURL(new root.Blob([source], { type: 'text/javascript' }));
    let created;
    try {
      created = new root.Worker(blobURL);
    } catch (error) {
      releaseBlob();
      throw error;
    }
    created.addEventListener('message', releaseBlob);
    created.addEventListener('error', releaseBlob);
    return created;
  }

  function request(data, timeout, timeoutMessage) {
    return new Promise((resolve, reject) => {
      if (!workerURL || typeof root.Worker !== 'function') {
        reject(new Error('Python execution is only available in browsers with Web Worker support.'));
        return;
      }
      worker ||= createWorker();
      const activeWorker = worker;
      const finish = (error, result) => {
        clearTimeout(timer);
        activeWorker.onmessage = activeWorker.onerror = activeWorker.onmessageerror = null;
        if (error) {
          activeWorker.terminate();
          if (worker === activeWorker) worker = null;
          releaseBlob();
          reject(error);
        } else resolve(result);
      };
      const timer = setTimeout(() => finish(new Error(timeoutMessage)), timeout);
      activeWorker.onmessage = ({ data: reply }) => finish(reply.error ? new Error(reply.error) : null, reply.result);
      activeWorker.onerror = activeWorker.onmessageerror = () => finish(new Error('The Python worker could not respond.'));
      try {
        activeWorker.postMessage(data);
      } catch (error) {
        finish(error);
      }
    });
  }

  function enqueue(work) {
    const pending = queue.then(work);
    queue = pending.catch(() => {});
    return pending;
  }

  async function prepare(packages) {
    if (!worker) status = 'loading';
    try {
      await request({ type: 'prepare', packages }, 60000, 'Loading Python or its packages timed out.');
      status = 'ready';
    } catch (error) {
      status = 'error';
      throw error;
    }
  }

  function prewarm(packages = []) {
    return enqueue(async () => {
      try {
        await prepare(packages);
        return true;
      } catch {
        return false;
      }
    });
  }

  function runCodeTests(userCode, testCode, { packages = [] } = {}) {
    return enqueue(async () => {
      let prepared = false;
      try {
        await prepare(packages);
        prepared = true;
        return await request({ type: 'run', code: userCode, tests: testCode }, 8000,
          'Tests timed out. Check your code for an infinite loop.');
      } catch (error) {
        status = 'error';
        return { passed: false, stdout: '', stderr: '', error: error.message || String(error),
          summary: prepared ? 'Python could not finish the tests.' : 'Could not load Python or its packages. Check your connection and try again.' };
      }
    });
  }

  const runner = { prewarm, runCodeTests, getStatus: () => status, buildRunnerScript };
  if (root) root.PythonRunner = runner;
  if (typeof module !== 'undefined' && module.exports) module.exports = runner;
})(typeof window !== 'undefined' ? window : null);
