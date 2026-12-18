(function (root) {
  'use strict';

  const fastapi = (anchor, title) => ({ title, url: `https://fastapi.tiangolo.com/async/#${anchor}` });
  const asyncer = (topic, title) => ({ title, url: `https://asyncer.tiangolo.com/${topic ? `tutorial/${topic}/` : ''}` });
  const docs = {
    burgers: fastapi('concurrent-burgers', 'FastAPI: Concurrent Burgers'),
    parallel: fastapi('parallel-burgers', 'FastAPI: Parallel Burgers'),
    compare: fastapi('is-concurrency-better-than-parallelism', 'FastAPI: Concurrency vs. parallelism'),
    await: fastapi('async-and-await', 'FastAPI: async and await'),
    coroutines: fastapi('coroutines', 'FastAPI: Coroutines'),
    ownAsync: fastapi('write-your-own-async-code', 'FastAPI: Write your own async code'),
    hurry: fastapi('in-a-hurry', 'FastAPI: In a hurry?'),
    details: fastapi('very-technical-details', 'FastAPI: Very technical details'),
    handlers: fastapi('path-operation-functions', 'FastAPI: Path operation functions'),
    dependencies: fastapi('dependencies', 'FastAPI: Dependencies'),
    subDependencies: fastapi('sub-dependencies', 'FastAPI: Sub-dependencies'),
    utilities: fastapi('other-utility-functions', 'FastAPI: Other utility functions'),
    ml: fastapi('concurrency-parallelism-web-machine-learning', 'FastAPI: Web and machine learning'),
    asyncer: asyncer('', 'Asyncer documentation'),
    runnify: asyncer('runnify', 'Asyncer: runnify'),
    soonify: asyncer('soonify', 'Asyncer: soonify'),
    soonValue: asyncer('soonify-return', 'Asyncer: Return values with SoonValue'),
    asyncify: asyncer('asyncify', 'Asyncer: asyncify'),
    syncify: asyncer('syncify', 'Asyncer: syncify'),
    syncifyFallback: asyncer('syncify-no-raise', 'Asyncer: syncify outside a worker thread')
  };

  const taskGroupShim = `# Teaching shim: only the Asyncer behavior used in this exercise.
import asyncio
from contextlib import asynccontextmanager


class PendingValueException(Exception):
    pass


class SoonValue:
    def __init__(self, task):
        self._task = task

    @property
    def ready(self):
        return self._task.done()

    @property
    def value(self):
        if not self.ready:
            raise PendingValueException('The task is still pending.')
        return self._task.result()


class _SoonGroup:
    def __init__(self, group):
        self._group = group

    def soonify(self, fn):
        def start(*args, **kwargs):
            return SoonValue(self._group.create_task(fn(*args, **kwargs)))
        return start


@asynccontextmanager
async def create_task_group():
    async with asyncio.TaskGroup() as group:
        yield _SoonGroup(group)`;

  const asyncifyShim = `# Teaching shim for nonblocking test fakes only. Real Asyncer uses a worker thread.
def asyncify(fn):
    async def invoke(*args, **kwargs):
        return fn(*args, **kwargs)
    return invoke`;

  // Three questions per section. Keep the IDs stable when updating copy.
  const sections = [
    { id: 'section-0', title: 'Section 0: Sync vs Async & Concurrent Burgers', tier: 0, prerequisites: [], questions: [
      {
        id: '0-1', prompt: 'In Concurrent Burgers, you get a ticket and chat while your burger cooks. What is the web API equivalent?',
        options: ['Compress an image with more CPU cores', 'Let the server handle another request while this one waits for an upstream response', 'Block the only event-loop thread until the upstream responds', 'Return a successful response before the upstream result is known'],
        correctIndex: 1,
        explanation: 'An async HTTP client lets the request suspend while waiting for network I/O. The loop can run another ready request; results are still returned when they actually arrive.',
        reference: docs.burgers
      },
      {
        id: '0-2', prompt: 'What changes in the Parallel Burgers analogy when multiple cashiers cook burgers at the same time?',
        options: ['The same worker can only switch tasks at await points', 'Each job is guaranteed to take less time', 'Nobody needs to wait in line', 'Multiple workers are doing work simultaneously'],
        correctIndex: 3,
        explanation: 'Concurrency overlaps lifetimes and can use just one worker. Parallelism executes work simultaneously, such as on multiple cores. A system can use both.',
        reference: docs.parallel
      },
      {
        id: '0-3', prompt: 'A pure-Python image filter spends nearly all its time computing pixels and does no network or disk I/O while it runs. What would improve throughput across independent images?',
        options: ['Distribute images among processes on multiple CPU cores', 'Declare the filter async def without changing its body', 'Use asyncio.gather on several async wrappers that call the filter directly', 'Add await asyncio.sleep(0) before each image and keep all computation on the same core'],
        correctIndex: 0,
        explanation: 'Cooperative scheduling does not make CPU work execute in parallel. Multiple processes can run independent pure-Python jobs on different cores; account for process startup and transfer costs.',
        reference: docs.compare
      }
    ] },
    { id: 'section-1', title: 'Section 1: async, await, and Coroutines', tier: 1, prerequisites: ['section-0'], questions: [
      {
        id: '1-1', prompt: 'What is pending immediately after this call, before it is awaited or scheduled?',
        code: 'async def answer():\n    return 42\n\npending = answer()',
        options: ['The integer 42', 'An asyncio.Task that Python has already scheduled', 'A coroutine object whose body has not run yet', 'A callback that a background thread is already executing'],
        correctIndex: 2,
        explanation: 'Calling an async def creates a coroutine object. Await it or schedule it to run the body. Dropping an unawaited coroutine can produce a RuntimeWarning.',
        reference: docs.coroutines
      },
      {
        id: '1-2', prompt: 'In an ordinary Python source file, which rewrite is valid and overlaps these independent fetches?',
        code: 'async def read_pair():\n    a = await fetch("a")\n    b = await fetch("b")\n    return a, b',
        options: ['Keep async def and use await asyncio.gather(fetch("a"), fetch("b"))', 'Change to plain def and keep both await expressions', 'Keep async def and return fetch("a"), fetch("b") without awaiting them', 'No rewrite is needed: the second await starts before the first finishes'],
        correctIndex: 0,
        explanation: 'Ordinary functions must be async def to contain await. Consecutive awaits are sequential here, because the second coroutine is not even created until the first finishes. gather schedules both and returns the results in input order.',
        reference: docs.await
      },
      {
        id: '1-3', kind: 'code', difficulty: 'Easy', filename: 'coro_basics.py',
        prompt: 'Implement async def prepare_label(item_id, lookup). Await the injected async lookup(item_id), then strip surrounding whitespace and uppercase the returned string.',
        examples: [{ input: 'await prepare_label(7, lookup)  # lookup(7) returns "  iced tea " when awaited', output: "'ICED TEA'" }],
        constraints: ['Keep prepare_label an async function.', 'Call and await lookup exactly once per label.'],
        starterCode: `async def prepare_label(item_id, lookup):
    return lookup(item_id)  # This returns a coroutine, not its result.`,
        solution: `async def prepare_label(item_id, lookup):
    label = await lookup(item_id)
    return label.strip().upper()`,
        testCode: `import asyncio
import inspect


async def _run_tests():
    assert inspect.iscoroutinefunction(prepare_label), 'Define prepare_label with async def.'
    calls = []

    async def lookup(item_id):
        calls.append(item_id)
        await asyncio.sleep(0)
        return {7: '  iced tea ', 42: '\\tcoffee\\n'}[item_id]

    for item_id, expected in [(7, 'ICED TEA'), (42, 'COFFEE')]:
        result = await prepare_label(item_id, lookup)
        if inspect.iscoroutine(result):
            result.close()
            raise AssertionError('Await lookup before returning its result.')
        assert result == expected, 'Strip surrounding whitespace and uppercase the label.'
    assert calls == [7, 42], 'Await lookup exactly once per label.'`,
        explanation: 'await lookup(item_id) resolves the coroutine to a string. The string operations are ordinary synchronous work and do not need await.',
        reference: docs.coroutines,
        references: [docs.coroutines, docs.await]
      }
    ] },
    { id: 'section-2', title: 'Section 2: Concurrent Execution with asyncio', tier: 1, prerequisites: ['section-0'], questions: [
      {
        id: '2-1', prompt: 'Two fetches run in an asyncio.TaskGroup. One raises an uncaught ValueError while the other is still waiting. What does the group do?',
        options: ['Return the successful results immediately and ignore the failure', 'Retry the failed fetch automatically', 'Let the waiting fetch run independently after the group exits', 'Cancel the unfinished sibling, wait for cleanup, and report the failure in an ExceptionGroup'],
        correctIndex: 3,
        explanation: 'TaskGroup owns its tasks and waits for them to finish or finish cancelling before exiting. Unlike TaskGroup, default gather propagates the first exception without automatically cancelling the siblings.',
        reference: docs.ownAsync
      },
      {
        id: '2-2', kind: 'code', difficulty: 'Medium', filename: 'concurrent_burgers.py',
        prompt: 'Implement async def order_burgers(orders, cook). Start all independent cook(order) calls concurrently and return a list of their results in the original order.',
        examples: [{ input: "await order_burgers(['veggie', 'classic'], cook)", output: "['ready:veggie', 'ready:classic']", explanation: 'The result order follows the input, even if classic finishes first.' }],
        constraints: ['Use asyncio.gather or asyncio.TaskGroup.', 'Await every cook call; keep result order and return [] for no orders.'],
        starterCode: `import asyncio


async def order_burgers(orders, cook):
    return [await cook(order) for order in orders]  # This waits in sequence.`,
        solution: `import asyncio


async def order_burgers(orders, cook):
    return await asyncio.gather(*(cook(order) for order in orders))`,
        testCode: `import asyncio


async def _run_tests():
    names = ['veggie', 'classic', 'double']
    started = set()
    all_started = asyncio.Event()
    finished = []
    double_done = asyncio.Event()

    async def cook(name):
        started.add(name)
        if started == set(names):
            all_started.set()
        await all_started.wait()
        if name != 'double':
            await double_done.wait()
        finished.append(name)
        if name == 'double':
            double_done.set()
        return f'ready:{name}'

    try:
        results = await asyncio.wait_for(order_burgers(names, cook), timeout=1)
    except TimeoutError:
        raise AssertionError('Start all cooks before waiting for any one to finish.') from None
    assert finished[0] == 'double', 'The test makes the last cook finish first.'
    assert results == [f'ready:{name}' for name in names], 'Return the results in input order.'
    assert await order_burgers([], cook) == [], 'No orders should produce an empty list.'`,
        explanation: 'gather runs the cooks concurrently and keeps their results in input order. The test uses events to prove overlap without benchmarking elapsed time.',
        reference: docs.ownAsync,
        references: [docs.ownAsync, docs.await]
      },
      {
        id: '2-3', kind: 'code', difficulty: 'Medium', filename: 'bounded_fetch.py',
        prompt: 'Implement async def fetch_all(urls, fetch, limit) for a positive limit. Fetch concurrently, with at most limit fetches active at once. Return results in input order.',
        examples: [{ input: "await fetch_all(['/a', '/b', '/c'], fetch, limit=2)", output: "['data:/a', 'data:/b', 'data:/c']" }],
        constraints: ['Use one shared asyncio.Semaphore(limit) per batch.', 'Hold a permit across each await fetch(url).', 'Use the available concurrency rather than awaiting all requests in sequence.'],
        starterCode: `import asyncio


async def fetch_all(urls, fetch, limit):
    return await asyncio.gather(*(fetch(url) for url in urls))  # No limit yet.`,
        solution: `import asyncio


async def fetch_all(urls, fetch, limit):
    permits = asyncio.Semaphore(limit)

    async def fetch_one(url):
        async with permits:
            return await fetch(url)

    return await asyncio.gather(*(fetch_one(url) for url in urls))`,
        testCode: `import asyncio


async def _run_tests():
    for limit in (1, 2, 3):
        urls = ['/c', '/a', '/b', '/a']
        release = asyncio.Event()
        active = peak = 0

        async def fetch(url):
            nonlocal active, peak
            active += 1
            peak = max(active, peak)
            if active == limit:
                release.set()
            try:
                await release.wait()
                await asyncio.sleep(0)
                return f'data:{url}'
            finally:
                active -= 1

        try:
            results = await asyncio.wait_for(fetch_all(urls, fetch, limit), timeout=1)
        except TimeoutError:
            raise AssertionError(f'Let {limit} fetches start together when capacity allows.') from None
        assert peak == limit, f'Respect the concurrency limit {limit}; observed {peak} active fetches.'
        assert results == [f'data:{url}' for url in urls], 'Return results in input order, including duplicates.'
    assert await fetch_all([], fetch, 2) == []`,
        explanation: 'Each scheduled task acquires a permit before calling fetch and releases it on leaving async with, even if the fetch fails. The cap is on active fetches, not the number of tasks created.',
        reference: docs.ownAsync,
        references: [docs.ownAsync]
      }
    ] },
    { id: 'section-3', title: 'Section 3: FastAPI async def vs def & Threadpool', tier: 2, prerequisites: ['section-1'], questions: [
      {
        id: '3-1', prompt: 'One FastAPI route only calls a blocking synchronous database driver; another uses an async driver that must be awaited. Which pair lets both requests wait without blocking the event loop?',
        options: ['Use async def for both and call the blocking driver directly', 'Use def for both and return the async driver’s coroutine', 'Use def for the blocking route and async def with await for the async route', 'Use async def for both and await both driver calls, even the synchronous one'],
        correctIndex: 2,
        explanation: 'FastAPI dispatches plain def handlers through an external worker threadpool via AnyIO and awaits them. Use async def when your library exposes awaitable I/O. One application can mix the two.',
        reference: docs.hurry
      },
      {
        id: '3-2', prompt: 'An async route uses a plain def dependency and calls an ordinary blocking def utility directly. What does FastAPI offload?',
        options: ['The dependency and any framework-managed sync sub-dependencies, but not the utility called directly', 'Every def in the route’s call stack', 'The entire async path operation', 'Neither: only route functions are ever offloaded'],
        correctIndex: 0,
        explanation: 'FastAPI manages dependencies and sub-dependencies the same way as routes. A direct Python utility call stays on the calling thread; inside async def, a blocking call there can stall the event loop. For trivial nonblocking handlers, plain def is not a speed shortcut: dispatch to a thread adds overhead.',
        reference: docs.utilities
      },
      {
        id: '3-3', kind: 'code', difficulty: 'Easy', filename: 'handler_choice.py',
        prompt: 'Implement two route-shaped functions without importing FastAPI: legacy_profile(user_id, blocking_lookup) uses a synchronous client, and live_profile(user_id, async_lookup) awaits an async client. Return {"name": looked_up_name} from each.',
        examples: [
          { input: 'legacy_profile(1, blocking_lookup)', output: "{'name': 'Ada'}" },
          { input: 'await live_profile(2, async_lookup)', output: "{'name': 'Grace'}" }
        ],
        constraints: ['Use plain def for legacy_profile and async def for live_profile.', 'Pass user_id unchanged to the matching injected lookup; the test uses nonblocking fakes.'],
        starterCode: `async def legacy_profile(user_id, blocking_lookup):
    ...


def live_profile(user_id, async_lookup):
    ...`,
        solution: `def legacy_profile(user_id, blocking_lookup):
    return {'name': blocking_lookup(user_id)}


async def live_profile(user_id, async_lookup):
    return {'name': await async_lookup(user_id)}`,
        testCode: `import asyncio
import inspect


async def _run_tests():
    assert not inspect.iscoroutinefunction(legacy_profile), 'Use plain def for the blocking route.'
    assert inspect.iscoroutinefunction(live_profile), 'Use async def for the async route.'
    calls = []

    def blocking_lookup(user_id):
        calls.append(('legacy', user_id))
        return {1: 'Ada', 3: 'Lin'}[user_id]

    async def async_lookup(user_id):
        calls.append(('live', user_id))
        await asyncio.sleep(0)
        return {2: 'Grace', 4: 'Sam'}[user_id]

    for user_id, name in [(1, 'Ada'), (3, 'Lin')]:
        assert legacy_profile(user_id, blocking_lookup) == {'name': name}
    for user_id, name in [(2, 'Grace'), (4, 'Sam')]:
        assert await live_profile(user_id, async_lookup) == {'name': name}
    assert calls == [('legacy', 1), ('legacy', 3), ('live', 2), ('live', 4)]`,
        explanation: 'In a registered FastAPI route, the synchronous handler would be offloaded by the framework; the async one yields when waiting on its async client. These route-shaped functions test the interface choice without simulating FastAPI itself.',
        reference: docs.handlers,
        references: [docs.hurry, docs.details, docs.handlers, docs.dependencies, docs.subDependencies, docs.utilities]
      }
    ] },
    { id: 'section-4', title: 'Section 4: Asyncer Basics, runnify & soonify', tier: 2, prerequisites: ['section-1', 'section-2'], questions: [
      {
        id: '4-1', prompt: 'From a synchronous CLI entry point with no running loop, which Asyncer call starts async def main(*, name) with a keyword argument?',
        options: ['asyncer.runnify(main)(name="World")', 'asyncer.runnify(main, name="World")', 'await asyncer.runnify(main)(name="World")', 'anyio.run(main, name="World")'],
        correctIndex: 0,
        explanation: 'Asyncer is a thin, typed layer over AnyIO. Like anyio.run, runnify starts async work from a sync entry point. It first returns a callable whose typed signature accepts main’s own positional and keyword arguments.',
        reference: docs.runnify
      },
      {
        id: '4-2', prompt: 'What can you safely do with the SoonValue returned by task_group.soonify(fetch)(name="A")?',
        code: 'async with asyncer.create_task_group() as task_group:\n    result = task_group.soonify(fetch)(name="A")',
        options: ['Always read result.value immediately: scheduling runs the task to completion', 'Await result directly to start the task', 'Check result.ready before reading inside the block, or read result.value after the group exits successfully', 'Read result.value inside the block and expect None whenever it is pending'],
        correctIndex: 2,
        explanation: 'soonify schedules a task and returns a SoonValue. Reading .value before the result is ready raises PendingValueException; after a successful group exit all tasks have completed. A ready task may legitimately return None.',
        reference: docs.soonValue
      },
      {
        id: '4-3', kind: 'code', difficulty: 'Medium', filename: 'soonify_group.py',
        prompt: 'Implement async def collect_labels(names, load_label). Use the supplied teaching shim for create_task_group(), schedule one load_label(name=...) per name with task_group.soonify, and return their values in input order after the group exits.',
        examples: [{ input: "await collect_labels(['b', 'a'], load_label)", output: "['B', 'A']", explanation: 'Collect the values in scheduling order, not completion order.' }],
        constraints: ['Leave the supplied stdlib shim unchanged; it models only the SoonValue and task group APIs used here.', 'Pass each name by keyword to the injected async function.', 'Read .value after the async with block, not while the tasks are pending.'],
        starterCode: `${taskGroupShim}


async def collect_labels(names, load_label):
    # Schedule each call in a task group, then collect the values.
    ...`,
        solution: `${taskGroupShim}


async def collect_labels(names, load_label):
    async with create_task_group() as task_group:
        handles = [task_group.soonify(load_label)(name=name) for name in names]
    return [handle.value for handle in handles]`,
        testCode: `import asyncio


async def _run_tests():
    # Observe the public teaching API without depending on its implementation.
    namespace = collect_labels.__globals__
    original_factory = namespace['create_task_group']
    scheduled = []
    reads = []

    class ObservedValue:
        def __init__(self, value, group):
            self._value = value
            self._group = group

        @property
        def ready(self):
            return self._value.ready

        @property
        def value(self):
            assert self._group.closed, 'Read .value after exiting the group.'
            reads.append(self)
            return self._value.value

    class ObservedGroup:
        def __init__(self):
            self.inner = original_factory()
            self.closed = False

        async def __aenter__(self):
            self.group = await self.inner.__aenter__()
            return self

        async def __aexit__(self, *args):
            result = await self.inner.__aexit__(*args)
            self.closed = True
            return result

        def soonify(self, fn):
            start = self.group.soonify(fn)

            def observe(*args, **kwargs):
                value = ObservedValue(start(*args, **kwargs), self)
                scheduled.append((fn, args, kwargs))
                return value

            return observe

    async def load_label(*, name):
        await asyncio.sleep(0)
        return name.upper() if name else None

    namespace['create_task_group'] = ObservedGroup
    try:
        names = ['b', '', 'a']
        assert await collect_labels(names, load_label) == ['B', None, 'A'], 'Return the actual values in input order.'
        assert scheduled == [(load_label, (), {'name': name}) for name in names], 'Schedule each call with soonify and pass name by keyword.'
        assert len(set(reads)) == len(names), 'Read each completed SoonValue.'
        assert await collect_labels([], load_label) == []
    finally:
        namespace['create_task_group'] = original_factory`,
        explanation: 'Save the SoonValue handles while scheduling; the group waits for its tasks at exit. Reading .value afterward retrieves the results in the original order. The local shim models this pattern using asyncio.TaskGroup without importing or installing Asyncer.',
        reference: docs.soonify,
        references: [docs.asyncer, docs.runnify, docs.soonify, docs.soonValue]
      }
    ] },
    { id: 'section-5', title: 'Section 5: Bridging Sync & Async (asyncify & syncify)', tier: 3, prerequisites: ['section-3', 'section-4'], questions: [
      {
        id: '5-1', prompt: 'An async handler calls asyncify(read_report), and a sync callback in that worker needs to call async fetch_metadata. Which description is correct?',
        options: ['asyncify runs read_report directly on the event-loop thread; syncify starts a new process', 'asyncify marks read_report async without moving it; syncify runs fetch_metadata in a new thread', 'asyncify runs fetch_metadata, and syncify runs read_report; both stay on the event-loop thread', 'await asyncify(read_report)(...) runs the blocking read in a worker thread; syncify(fetch_metadata)(...) can call back into the main async loop from the worker'],
        correctIndex: 3,
        explanation: 'Asyncify moves blocking synchronous work off the loop. Syncify bridges the other direction: an AnyIO worker thread can synchronously wait for a result from the event loop that started it.',
        reference: docs.syncify
      },
      {
        id: '5-2', prompt: 'A mainly synchronous migration loops over many IDs, calling syncify(fetch, raise_sync_error=False)(id) from the main thread with no event loop. What is a cheaper design?',
        options: ['Wrap each ID in its own separate anyio.run call so the loop can be reused', 'Call runnify once on an async batch function and do all the awaits within that loop', 'Add more syncify wrappers so the inner wrapper keeps the old event loop alive', 'Use plain fetch(id) without awaiting; the sync loop will execute the coroutine'],
        correctIndex: 1,
        explanation: 'Outside the worker context, raise_sync_error=False lets syncify fall back to anyio.run. Repeated calls from the sync main thread repeatedly start and tear down an event loop. One async batch avoids that overhead.',
        reference: docs.syncifyFallback
      },
      {
        id: '5-3', kind: 'code', difficulty: 'Easy', filename: 'bridge_asyncify.py',
        prompt: 'Implement async def load_report(path, read_text). Adapt the injected synchronous read_text with asyncify, await the adapted call with path=path, and strip surrounding whitespace from its result.',
        examples: [{ input: 'await load_report("report.txt", read_text)  # read_text returns "  ready  "', output: "'ready'" }],
        constraints: ['Use await asyncify(read_text)(path=path); do not call read_text directly.', 'The supplied asyncify is a thread-free teaching shim, not real offloading. It must only be used with these nonblocking test fakes.'],
        starterCode: `${asyncifyShim}


async def load_report(path, read_text):
    # Adapt and await read_text before processing its result.
    ...`,
        solution: `${asyncifyShim}


async def load_report(path, read_text):
    return (await asyncify(read_text)(path=path)).strip()`,
        testCode: `import asyncio


async def _run_tests():
    namespace = load_report.__globals__
    original_asyncify = namespace['asyncify']
    events = []

    def read_text(*, path):
        events.append(('read', path))
        return {'report.txt': '  ready  ', 'empty.txt': '  '}[path]

    def observed_asyncify(fn):
        assert fn is read_text, 'Adapt the injected synchronous function itself.'
        bridge = original_asyncify(fn)

        async def invoke(*args, **kwargs):
            assert not args and set(kwargs) == {'path'}, 'Pass path by keyword.'
            events.append(('await', kwargs['path']))
            await asyncio.sleep(0)
            return await bridge(*args, **kwargs)

        return invoke

    namespace['asyncify'] = observed_asyncify
    try:
        assert await load_report('report.txt', read_text) == 'ready', 'Await the bridge and strip the result.'
        assert await load_report('empty.txt', read_text) == '', 'Handle an all-whitespace report.'
        assert events == [('await', 'report.txt'), ('read', 'report.txt'), ('await', 'empty.txt'), ('read', 'empty.txt')], 'Call read_text once per report through the awaited bridge.'
    finally:
        namespace['asyncify'] = original_asyncify`,
        explanation: 'First wrap the function, then call and await the wrapper. Real Asyncer uses a worker thread; the browser shim verifies the calling pattern only and deliberately does not accept real blocking workloads.',
        reference: docs.asyncify,
        references: [docs.asyncify, docs.syncify, docs.syncifyFallback]
      }
    ] },
    { id: 'section-6', title: 'Section 6: Real-World AI & FastAPI Concurrency Patterns', tier: 4, prerequisites: ['section-5'], questions: [
      {
        id: '6-1', prompt: 'A FastAPI endpoint waits on remote embeddings and then runs a CPU-bound pure-Python ranking step. What is a good production design when ranking needs multiple cores?',
        options: ['Call both steps directly in an async handler and assume async def spreads work across cores', 'Use a synchronous handler to gain CPU parallelism automatically', 'Use async I/O for remote calls and move independent CPU-heavy units to a bounded pool of processes or separate inference workers', 'Use soonify for both steps on the same event loop to parallelize the CPU work'],
        correctIndex: 2,
        explanation: 'Async I/O keeps the API available while the upstream is pending. Use separate processes for CPU-heavy pure-Python parallelism and bound work to avoid saturating the server. Native ML runtimes may already use threads or accelerators, so measure before adding workers.',
        reference: docs.ml
      },
      {
        id: '6-2', prompt: 'An async route fans out to several LLM and tool APIs. All results are required, but the request has one overall deadline. Which approach leaves the least work running after failure or timeout?',
        options: ['Use asyncio.timeout around an asyncio.TaskGroup, with async clients that propagate cancellation', 'Create detached tasks and return as soon as a timer expires, without cancelling them', 'Catch and suppress CancelledError inside every tool call so it finishes in the background', 'Await each call in sequence with a fresh full request timeout for each call'],
        correctIndex: 0,
        explanation: 'An overall timeout bounds the wait; TaskGroup cancels and joins unfinished children before exiting when the deadline or a child failure cancels the group. Let cancellation propagate after cleanup. Local cancellation does not guarantee a remote provider stops work.',
        reference: docs.ownAsync
      },
      {
        id: '6-3', prompt: 'An async route must use a blocking sync SDK once and also call two independent async tools. Which combination fits without changing the route to sync?',
        options: ['Call the SDK directly; await the async tools in sequence', 'Use syncify for the blocking SDK and put both async tools in a process pool', 'Use soonify directly on the blocking SDK; run both async tools with syncify from the event-loop thread', 'Await asyncify around the SDK; schedule the two async tools with task_group.soonify and read their values after the group exits'],
        correctIndex: 3,
        explanation: 'asyncify offloads a blocking sync call from async code. A task group gives independent async tools overlapping waits and a clear lifetime. Use def for a route that is itself synchronous, syncify for calling async from sync inside an AnyIO worker, and processes for CPU-bound work when parallelism is needed.',
        reference: docs.asyncer
      }
    ] }
  ];

  const fastapiModule2 = {
    id: 'module-2-sync-async', title: 'Module 2: Concurrency, Sync & Async, and Asyncer', status: 'active',
    prerequisites: ['module-1'],
    description: 'Learn when to use async I/O, run independent work together, and bridge sync libraries into FastAPI without blocking the event loop.',
    references: [docs.burgers, docs.await, docs.details, docs.ml, docs.asyncer],
    sectionGraph: sections.map(({ id, tier, prerequisites }) => ({ id, tier, prerequisites })),
    questions: sections.flatMap(section => section.questions.map(question => ({
      ...question, sectionId: section.id, sectionTitle: section.title
    })))
  };

  if (root) root.FASTAPI_MODULE_2 = fastapiModule2;
  if (typeof module !== 'undefined' && module.exports) module.exports = fastapiModule2;
})(typeof window !== 'undefined' ? window : null);
