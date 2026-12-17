(function (root) {
  'use strict';
  if (!root) return;

  const document = root.document;
  let nextEditor = 0;

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    node.append(...children);
    return node;
  }

  function write(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }

  function editLines(input, transform) {
    const { value, selectionStart: start, selectionEnd: end } = input;
    const first = start === 0 ? 0 : value.lastIndexOf('\n', start - 1) + 1;
    const lastBreak = value.indexOf('\n', start === end ? end : end - 1);
    const last = lastBreak === -1 ? value.length : lastBreak;
    const before = value.slice(first, last).split('\n');
    const after = transform(before);
    input.setRangeText(after.join('\n'), first, last, start === end ? 'end' : 'select');
    if (start === end) {
      const caret = Math.max(first, start + after[0].length - before[0].length);
      input.setSelectionRange(caret, caret);
    }
  }

  function mount(container, opts) {
    const id = `python-editor-${++nextEditor}`;
    const hintId = `${id}-hint`;
    const filename = opts.filename || 'solution.py';
    const shell = el('section', { class: 'vscode-shell', 'aria-label': 'Python coding workspace' });
    const field = el('textarea', { id, class: 'vscode-input', wrap: 'off', spellcheck: 'false', autocapitalize: 'off',
      autocorrect: 'off', autocomplete: 'off', 'aria-label': `Python code: ${filename}`, 'aria-describedby': hintId });
    field.value = opts.value ?? '';
    field.readOnly = Boolean(opts.readOnly);
    const hint = el('p', { class: 'vscode-hint', id: hintId },
      'Ctrl/⌘ + Enter runs tests. Ctrl/⌘ + / toggles comments. Press Esc, then Tab to leave the editor.');
    let cm = null;
    let fontSize = 14;
    let wrap = false;
    let syncing = false;
    let escapeTab = false;
    let destroyed = false;
    let wrapFrame = null;
    const value = () => cm ? cm.getValue() : field.value;
    const focus = () => cm ? cm.focus() : field.focus();
    const action = (text, handler, attrs = {}) => {
      const button = el('button', { type: 'button', class: 'ide-control', ...attrs }, text);
      button.addEventListener('click', handler);
      return button;
    };
    const run = action('Run Tests', () => opts.onRun(), { class: 'ide-control ide-run', title: 'Run Tests (Ctrl/⌘ + Enter)' });
    const reset = action('Reset', () => opts.onReset(), { title: 'Restore starter code' });
    const wrapButton = action('Wrap', () => {
      wrap = !wrap;
      wrapButton.setAttribute('aria-pressed', String(wrap));
      if (cm) cm.setOption('lineWrapping', wrap);
      else {
        field.wrap = wrap ? 'soft' : 'off';
        frame.classList.toggle('is-wrapped', wrap);
        scheduleWrap();
      }
    }, { 'aria-pressed': 'false', 'aria-label': 'Wrap long lines' });
    const smaller = action('A−', () => size(-1), { 'aria-label': 'Decrease editor font size' });
    const bigger = action('A+', () => size(1), { 'aria-label': 'Increase editor font size' });
    function size(delta = 0) {
      fontSize += delta;
      shell.style.setProperty('--editor-font-size', `${fontSize}px`);
      smaller.disabled = fontSize <= 12;
      bigger.disabled = fontSize >= 22;
      if (cm) cm.refresh();
      else scheduleWrap();
    }
    const copyMessage = el('span', { class: 'sr-only', role: 'status' });
    const copy = action('Copy', async () => {
      try {
        if (!root.navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await root.navigator.clipboard.writeText(value());
        if (!destroyed) write(copyMessage, 'Code copied.');
      } catch {
        if (!destroyed) write(copyMessage, 'Could not copy. Select and copy your code from the editor instead.');
      }
    }, { 'aria-label': 'Copy Python code' });
    const windowDots = el('span', { class: 'ide-window-dots', 'aria-hidden': 'true' }, el('i'), el('i'), el('i'));
    const file = el('div', { class: 'ide-file', title: filename },
      el('span', { class: 'ide-python-icon', 'aria-hidden': 'true' }, 'Py'), el('span', { class: 'ide-filename' }, filename));
    const toolbar = el('div', { class: 'ide-toolbar', role: 'group', 'aria-label': 'Editor controls' },
      smaller, bigger, wrapButton, copy, reset, run, copyMessage);
    const top = el('div', { class: 'vscode-tabbar' }, windowDots, file, toolbar);
    const frame = el('div', { class: 'vscode-frame' }, field);
    const cursor = el('span');
    const status = el('span', { class: 'ide-run-status', role: 'status' }, 'Not attempted');
    const statusbar = el('div', { class: 'vscode-statusbar' }, cursor, el('span', {}, 'Spaces: 4'), el('span', {}, 'UTF-8'),
      el('span', {}, 'Python 3 (Pyodide)'), status);

    const banner = el('p', { class: 'ide-test-banner', role: 'status' });
    const error = el('pre', { class: 'ide-output', tabindex: '0', 'aria-label': 'Python error details', hidden: '' });
    const results = el('div', { class: 'ide-terminal-body', id: `${id}-results`, role: 'tabpanel', tabindex: '0',
      'aria-labelledby': `${id}-results-tab` }, banner, error);
    const consoleOutput = el('pre', { class: 'ide-output', 'aria-label': 'Python stdout and stderr' });
    const consolePanel = el('div', { class: 'ide-terminal-body', id: `${id}-console`, role: 'tabpanel', tabindex: '0',
      'aria-labelledby': `${id}-console-tab`, hidden: '' }, consoleOutput);
    const panels = [results, consolePanel];
    const tabs = panels.map((panel, index) => action(index === 0 ? 'Test Result' : 'Console', () => selectTab(index), {
      id: `${panel.id}-tab`, class: 'ide-terminal-tab', role: 'tab', 'aria-controls': panel.id
    }));
    function selectTab(index, moveFocus = false) {
      tabs.forEach((tab, i) => {
        tab.setAttribute('aria-selected', String(i === index));
        tab.tabIndex = i === index ? 0 : -1;
        panels[i].hidden = i !== index;
      });
      if (moveFocus) tabs[index].focus();
    }
    const tablist = el('div', { role: 'tablist', class: 'ide-terminal-tabs', 'aria-label': 'Terminal views' }, ...tabs);
    tablist.addEventListener('keydown', event => {
      const here = tabs.indexOf(event.target);
      if (here === -1) return;
      let next;
      switch (event.key) {
        case 'ArrowLeft': next = (here + tabs.length - 1) % tabs.length; break;
        case 'ArrowRight': next = (here + 1) % tabs.length; break;
        case 'Home': next = 0; break;
        case 'End': next = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      selectTab(next, true);
    });
    selectTab(0);
    const terminal = el('section', { class: 'vscode-terminal', 'aria-label': 'Python terminal' },
      el('div', { class: 'ide-terminal-header' }, el('span', { class: 'ide-terminal-caption' }, 'Terminal'), tablist), results, consolePanel);
    shell.append(top, frame, statusbar, hint, terminal);
    container.append(shell);

    function cursorActivity() {
      let line, column;
      if (cm) {
        ({ line, ch: column } = cm.getCursor());
      } else {
        const before = field.value.slice(0, field.selectionDirection === 'backward' ? field.selectionStart : field.selectionEnd);
        line = before.split('\n').length - 1;
        column = before.length - before.lastIndexOf('\n') - 1;
      }
      write(cursor, `Ln ${line + 1}, Col ${column + 1}`);
    }

    let gutter, numbers, mirror, observer;
    function syncScroll() { gutter.scrollTop = field.scrollTop; }
    function syncNumbers() {
      const lines = field.value.split('\n');
      if (numbers.childElementCount !== lines.length) numbers.replaceChildren(...lines.map((_, i) => el('div', {}, String(i + 1))));
      if (wrap) {
        mirror.style.width = `${field.clientWidth}px`;
        mirror.replaceChildren(...lines.map(line => el('div', {}, line || '\u00a0')));
        // Read all sizes before updating the visible gutter to avoid repeated layouts.
        const heights = Array.from(mirror.children, row => row.getBoundingClientRect().height);
        Array.from(numbers.children).forEach((row, i) => { row.style.height = `${heights[i]}px`; });
      } else {
        mirror.replaceChildren();
        Array.from(numbers.children).forEach(row => row.style.removeProperty('height'));
      }
      syncScroll();
    }
    function scheduleWrap() {
      if (wrapFrame !== null) return;
      wrapFrame = root.requestAnimationFrame(() => { wrapFrame = null; syncNumbers(); });
    }
    function changed() {
      if (!cm) scheduleWrap();
      cursorActivity();
      if (!syncing) opts.onChange(value());
    }

    const CodeMirror = root.CodeMirror;
    if (typeof CodeMirror?.fromTextArea === 'function') {
      const runShortcut = () => { if (!run.disabled) opts.onRun(); };
      cm = CodeMirror.fromTextArea(field, {
        mode: 'python', theme: 'vscode-dark', indentUnit: 4, tabSize: 4, indentWithTabs: false,
        lineNumbers: true, styleActiveLine: true, matchBrackets: true, autoCloseBrackets: true,
        lineWrapping: wrap, readOnly: field.readOnly, screenReaderLabel: `Python code: ${filename}`,
        extraKeys: {
          Tab: editor => editor.somethingSelected() ? editor.indentSelection('add') : editor.replaceSelection('    ', 'end', '+input'),
          'Shift-Tab': 'indentLess', 'Cmd-Enter': runShortcut, 'Ctrl-Enter': runShortcut,
          'Cmd-/': 'toggleComment', 'Ctrl-/': 'toggleComment', Esc: () => { escapeTab = true; }
        }
      });
      cm.getInputField().setAttribute('aria-describedby', hintId);
      cm.on('change', changed);
      cm.on('cursorActivity', cursorActivity);
      cm.on('blur', () => { escapeTab = false; });
      cm.getWrapperElement().addEventListener('keydown', event => {
        // Stop CodeMirror's keymap without cancelling the browser's normal Tab action.
        if (event.key === 'Tab' && (escapeTab || field.readOnly)) event.stopPropagation();
        if (event.key !== 'Escape') escapeTab = false;
      }, true);
    } else {
      frame.classList.add('vscode-fallback');
      numbers = el('div', { class: 'vscode-numbers' });
      gutter = el('div', { class: 'vscode-gutter', 'aria-hidden': 'true' }, numbers);
      mirror = el('div', { class: 'vscode-mirror', 'aria-hidden': 'true' });
      frame.prepend(gutter);
      frame.append(mirror);
      if (typeof root.ResizeObserver === 'function') {
        observer = new root.ResizeObserver(scheduleWrap);
        observer.observe(field);
      }
      field.addEventListener('input', changed);
      field.addEventListener('scroll', syncScroll);
      for (const event of ['click', 'select', 'keyup', 'focus']) field.addEventListener(event, cursorActivity);
      field.addEventListener('blur', () => { escapeTab = false; });
      field.addEventListener('keydown', event => {
        if (event.isComposing || field.readOnly) return;
        if (event.key === 'Escape') { escapeTab = true; return; }
        const canLeave = escapeTab;
        escapeTab = false;
        if (event.key === 'Tab' && canLeave) return;
        if (event.ctrlKey || event.metaKey) {
          if (event.key === 'Enter') {
            event.preventDefault();
            if (!run.disabled) opts.onRun();
          } else if (event.key === '/') {
            event.preventDefault();
            editLines(field, lines => lines.every(line => /^\s*#/.test(line))
              ? lines.map(line => line.replace(/^(\s*)# ?/, '$1')) : lines.map(line => line.replace(/^(\s*)/, '$1# ')));
            changed();
          }
        } else if (!event.altKey && event.key === 'Tab') {
          event.preventDefault();
          if (!event.shiftKey && field.selectionStart === field.selectionEnd) field.setRangeText('    ', field.selectionStart, field.selectionEnd, 'end');
          else editLines(field, lines => lines.map(line => event.shiftKey ? line.replace(/^(?: {1,4}|\t)/, '') : `    ${line}`));
          changed();
        } else if (!event.altKey && event.key === 'Enter') {
          event.preventDefault();
          const line = field.value.slice(0, field.selectionStart).split('\n').at(-1);
          const indent = line.match(/^[ \t]*/)[0] + (line.trimEnd().endsWith(':') ? '    ' : '');
          field.setRangeText(`\n${indent}`, field.selectionStart, field.selectionEnd, 'end');
          changed();
        }
      });
      syncNumbers();
    }

    function setOutput(result = {}, { running = false, stale = false } = {}) {
      banner.className = `ide-test-banner${!running && !stale && result.summary ? result.passed ? ' is-passed' : ' is-failed' : ''}`;
      write(banner, running ? 'Running Python tests…' : stale ? `Previous run: ${result.summary || 'Run tests again.'}` :
        result.summary || 'Run your code to see test results.');
      const details = running ? '' : result.error || '';
      error.hidden = !details;
      write(error, details);
      const streams = [result.stdout && `stdout:\n${result.stdout.trimEnd()}`, result.stderr && `stderr:\n${result.stderr.trimEnd()}`].filter(Boolean).join('\n\n');
      write(consoleOutput, running ? 'Waiting for Python output…' : streams ? `${stale ? 'Output from the previous run:\n\n' : ''}${streams}` :
        result.summary ? 'No stdout or stderr from the last run.' : 'Python stdout and stderr will appear here.');
    }
    size();
    cursorActivity();
    setOutput();
    return {
      setValue(code) {
        // Reset is programmatic; the app updates the quiz answer separately.
        syncing = true;
        try {
          if (cm) {
            cm.setValue(code);
            cm.clearHistory();
            cm.setCursor(0, 0);
            cm.scrollTo(0, 0);
          } else {
            field.value = code;
            field.setSelectionRange(0, 0);
            field.scrollTop = field.scrollLeft = 0;
            syncNumbers();
          }
          cursorActivity();
        } finally { syncing = false; }
      },
      setStatus(text, kind) { write(status, text); status.dataset.kind = kind; },
      setOutput,
      setRunning(running) {
        run.disabled = reset.disabled = Boolean(running || opts.readOnly);
        shell.setAttribute('aria-busy', String(Boolean(running)));
      },
      focus,
      destroy() {
        destroyed = true;
        if (wrapFrame !== null) root.cancelAnimationFrame(wrapFrame);
        observer?.disconnect();
        if (cm) {
          cm.off('change', changed);
          cm.off('cursorActivity', cursorActivity);
          cm.toTextArea();
          cm = null;
        }
        shell.remove();
      }
    };
  }

  root.CodeEditor = { mount };
})(typeof window !== 'undefined' ? window : null);
