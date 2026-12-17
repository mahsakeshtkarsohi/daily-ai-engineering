(function () {
  'use strict';

  const catalog = window.COURSE_CATALOG;
  const { getQuestionKind, getModuleQuestions, summarizeSections, gradeQuiz, getMissedQuestions, validateCatalog } = window.QuizEngine;
  const python = window.PythonRunner;
  const RUNNER_MISSING = 'Python execution is unavailable because the Python runner failed to load. Reload the page to try again.';
  const app = document.getElementById('app');
  const headerProgress = document.getElementById('header-progress');
  const letters = 'ABCD';
  const progress = window.QuizStorage.createProgressStore();
  const state = { view: 'catalog', course: null, module: null, section: null, quiz: null, result: null, filter: 'all' };

  function bestScoreLabel(best) {
    if (best?.full) return `Best full quiz: ${best.full.percentage}%`;
    const sections = Object.entries(best ?? {}).filter(([scope]) => scope.startsWith('section:'));
    if (!sections.length) return 'Active module';
    const highest = Math.max(...sections.map(([, score]) => score.percentage));
    return `Best section quiz: ${highest}%`;
  }

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value !== null && value !== undefined) node.setAttribute(key, value);
    }
    node.append(...children.flat().filter(child => child !== null && child !== undefined));
    return node;
  }

  function button(label, action, variant = '', attrs = {}) {
    const node = el('button', { type: 'button', class: `button ${variant}`, ...attrs }, label);
    node.addEventListener('click', action);
    return node;
  }

  function pill(text, kind = '') {
    return el('span', { class: `pill ${kind}` }, text);
  }

  function referenceLink(reference) {
    return el('a', { class: 'reference-link', href: reference.url, target: '_blank', rel: 'noopener noreferrer' },
      reference.title, el('span', { 'aria-hidden': 'true' }, ' \u2197'), el('span', { class: 'sr-only' }, ' (opens in new tab)'));
  }

  function referenceBar(question) {
    return el('aside', { class: 'reference-bar', 'aria-label': 'Reference' },
      el('strong', {}, 'Reference'),
      el('div', { class: 'reference-links' }, state.module.references.map(referenceLink)),
      question ? el('div', { class: 'question-reference' }, el('span', {}, 'This question:'), referenceLink(question.reference)) : null);
  }

  function hero(label, title, description) {
    return el('div', { class: 'hero' }, el('p', { class: 'eyebrow' }, label), el('h1', { id: 'view-title', tabindex: '-1' }, title),
      el('p', { class: 'lede' }, description));
  }

  function breadcrumb(includeModule = false) {
    return el('nav', { class: 'breadcrumb', 'aria-label': 'Breadcrumb' },
      button('Course Catalog', () => show('catalog'), 'text'),
      includeModule ? el('span', { 'aria-hidden': 'true' }, '/') : null,
      includeModule ? button('Back to Module', () => show('module'), 'text') : null);
  }

  function renderCatalog() {
    const active = catalog.courses.filter(course => course.status === 'active');
    const roadmap = catalog.courses.filter(course => course.status === 'coming_soon');
    return [
      hero('Learning catalog', 'Daily AI Engineering', 'Build confidence in Python, APIs, and AI engineering one concept at a time.'),
      el('section', { class: 'stack', 'aria-labelledby': 'active-title' },
        el('h2', { id: 'active-title' }, 'Available now'),
        active.map(course => el('article', { class: 'panel' },
          el('div', { class: 'course-heading' }, el('div', {},
            el('h3', {}, course.title), el('p', { class: 'muted' }, course.description)), pill('Active course', 'accent')),
          el('ol', { class: 'module-list' }, course.modules.map(module => {
            const best = progress.getModuleProgress(course.id, module.id)?.best;
            return el('li', { class: 'module-row' },
              el('div', {}, el('h4', {}, module.title), el('p', { class: 'muted' }, module.description)),
              module.status === 'active'
                ? el('div', { class: 'module-actions' }, pill(bestScoreLabel(best), 'accent'),
                  button(/^(Module \d+)/.test(module.title) ? `Open ${module.title.split(':')[0]}` : 'Open module', () => {
                    state.course = course;
                    state.module = module;
                    state.section = null;
                    show('module');
                  }))
                : pill('Coming soon'));
          }))))),
      el('section', { class: 'stack', 'aria-labelledby': 'roadmap-title' },
        el('h2', { id: 'roadmap-title' }, 'On the roadmap'),
        el('div', { class: 'roadmap-grid' }, roadmap.map(course => el('article', { class: 'panel roadmap-card' },
          pill('Coming soon'), el('h3', {}, course.title), el('p', { class: 'muted' }, course.description)))))
    ];
  }

  function renderModule() {
    const all = getModuleQuestions(state.module);
    const codeCount = all.filter(question => getQuestionKind(question) === 'code').length;
    const sections = summarizeSections(all);
    const best = progress.getModuleProgress(state.course.id, state.module.id)?.best;
    const select = el('select', { id: 'section-select' },
      el('option', { value: '' }, 'Choose a section'),
      sections.map(({ id, title, total }) => {
        const score = best?.[`section:${id}`];
        return el('option', { value: id }, `${title} (${total})${score ? `, best ${score.percentage}%` : ''}`);
      }));
    select.value = state.section || '';
    const start = button('Start selected section', () => startQuiz(select.value), 'secondary', { disabled: select.value ? null : '' });
    select.addEventListener('change', () => {
      state.section = select.value || null;
      start.disabled = !select.value;
    });
    const moduleNumber = state.module.title.match(/^Module \d+/)?.[0] || 'module';
    return [breadcrumb(), hero(state.course.title, state.module.title, state.module.description), referenceBar(),
      el('section', { class: 'panel start-panel', 'aria-labelledby': 'start-title' },
        el('h2', { id: 'start-title' }, 'Choose what to practice'),
        el('p', { class: 'muted' }, 'Work through the whole module or review one topic. You\u2019ll see your score and explanations only after you submit.'),
        el('div', { class: 'start-grid' },
          el('div', { class: 'start-choice' }, el('h3', {}, 'Full module'),
            el('p', { class: 'muted' }, `${sections.length} sections \u00b7 ${all.length} questions`),
            codeCount ? el('p', {}, pill(`${codeCount} hands-on coding ${codeCount === 1 ? 'exercise' : 'exercises'}`, 'accent')) : null,
            button(`Start Full ${moduleNumber} (${all.length} questions)`, () => startQuiz(null))),
          el('div', { class: 'start-choice' }, el('label', { for: 'section-select' }, 'Practice a specific section'), select, start)))];
  }

  function startQuiz(sectionId, retryQuestions = null) {
    const questions = retryQuestions || getModuleQuestions(state.module, sectionId);
    if (!questions.length) return;
    state.quiz = { sectionId, questions, retry: retryQuestions !== null, index: 0, answers: new Map(), running: new Map(), submitting: false };
    state.result = null;
    show('quiz');
    if (python && questions.some(question => getQuestionKind(question) === 'code')) void python.prewarm();
  }

  function currentQuestion() {
    return state.quiz.questions[state.quiz.index];
  }

  function chooseAnswer(index) {
    if (state.quiz.submitting || getQuestionKind(currentQuestion()) === 'code') return;
    state.quiz.answers.set(currentQuestion().id, index);
    render(`[data-answer="${index}"]`, true);
  }

  function moveTo(index) {
    if (state.quiz.submitting) return;
    state.quiz.index = index;
    render('#question-title');
  }

  // Tokenize only the display snippet. Everything is inserted as text, never parsed as HTML.
  function codeBlock(code) {
    if (!code) return null;
    const pattern = /#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:def|class|return|None|True|False)\b|\b\d+(?:\.\d+)?\b/g;
    const tokens = [];
    let offset = 0;
    for (const match of code.matchAll(pattern)) {
      const token = match[0];
      const kind = token[0] === '#' ? 'comment' : /^['"]/.test(token) ? 'string' : /^\d/.test(token) ? 'number' : 'keyword';
      tokens.push(code.slice(offset, match.index), el('span', { class: `token-${kind}` }, token));
      offset = match.index + token.length;
    }
    tokens.push(code.slice(offset));
    return el('pre', { tabindex: '0', 'aria-label': 'Python code' }, el('code', {}, tokens));
  }

  function meter(value, max, label) {
    return el('progress', { value, max, 'aria-label': label });
  }

  function isEdited(question, answer) {
    const code = answer?.code.trim();
    return Boolean(code && code !== question.starterCode.trim());
  }

  function isAnswered(quiz, question) {
    const answer = quiz.answers.get(question.id);
    return getQuestionKind(question) === 'choice' ? quiz.answers.has(question.id) : Boolean(answer?.ran || isEdited(question, answer));
  }

  function answeredCount(quiz) {
    return quiz.questions.filter(question => isAnswered(quiz, question)).length;
  }

  function refreshQuizProgress(quiz) {
    if (state.view !== 'quiz' || state.quiz !== quiz) return;
    const count = answeredCount(quiz);
    const answeredNode = app.querySelector('#answered-count');
    if (answeredNode) answeredNode.textContent = `${count} answered`;
    const earlySubmit = app.querySelector('#submit-early');
    if (earlySubmit) earlySubmit.hidden = count === 0 && !quiz.submitting;
    app.querySelectorAll('[data-question-dot]').forEach((dot, index) => {
      const answered = isAnswered(quiz, quiz.questions[index]);
      dot.classList.toggle('answered', answered);
      dot.setAttribute('aria-label', `Question ${index + 1}: ${answered ? 'answered' : 'unanswered'}`);
    });
    quiz.refreshEditor?.();
  }

  function codeStatus(answer, running = false) {
    if (running) return ['Running tests…', 'accent'];
    if (answer?.stale) return ['Edited — run again', 'warning'];
    if (!answer?.ran) return ['Not attempted', ''];
    return answer.passed ? ['Passed', 'success'] : ['Failed', 'warning'];
  }

  function runQuestion(quiz, question) {
    const id = question.id;
    if (quiz.running.has(id)) return quiz.running.get(id);
    const code = quiz.answers.get(id)?.code ?? question.starterCode;
    if (!python) {
      quiz.answers.set(id, { code, passed: false, output: RUNNER_MISSING, ran: true, stale: false, error: RUNNER_MISSING });
      refreshQuizProgress(quiz);
      return Promise.resolve();
    }
    const run = python.runCodeTests(code, question.testCode, { packages: question.packages }).then(result => {
      const current = quiz.answers.get(id)?.code ?? question.starterCode;
      const output = [result.summary, result.stdout && `stdout:\n${result.stdout.trimEnd()}`,
        result.stderr && `stderr:\n${result.stderr.trimEnd()}`, result.error].filter(Boolean).join('\n\n');
      quiz.answers.set(id, { code: current, passed: result.passed, output, ran: true, stale: current !== code, error: result.error });
    }).finally(() => {
      quiz.running.delete(id);
      refreshQuizProgress(quiz);
    });
    quiz.running.set(id, run);
    refreshQuizProgress(quiz);
    return run;
  }

  function indentEditor(editor, outdent) {
    const { value, selectionStart: start, selectionEnd: end } = editor;
    if (!outdent && start === end) {
      editor.setRangeText('    ', start, end, 'end');
      return;
    }
    const first = start === 0 ? 0 : value.lastIndexOf('\n', start - 1) + 1;
    const lastBreak = value.indexOf('\n', start === end ? end : end - 1);
    const last = lastBreak === -1 ? value.length : lastBreak;
    const lines = value.slice(first, last).split('\n');
    const changed = lines.map(line => outdent ? line.replace(/^(?: {1,4}|\t)/, '') : `    ${line}`);
    editor.setRangeText(changed.join('\n'), first, last, start === end ? 'end' : 'select');
    if (start === end) {
      const caret = Math.max(first, start + changed[0].length - lines[0].length);
      editor.setSelectionRange(caret, caret);
    }
  }

  function renderCodeEditor(quiz, question) {
    const id = question.id;
    const gutter = el('div', { class: 'editor-gutter', 'aria-hidden': 'true' });
    const numbers = el('div', {});
    gutter.append(numbers);
    const editor = el('textarea', { id: 'python-editor', class: 'python-input', wrap: 'off', spellcheck: 'false',
      autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off', 'aria-describedby': 'editor-hint' });
    editor.value = quiz.answers.get(id)?.code ?? question.starterCode;
    editor.readOnly = quiz.submitting;
    const status = el('span', { role: 'status' });
    const output = el('pre', { class: 'test-console', tabindex: '0', 'aria-label': 'Python test output' });
    const run = button('Run Tests', () => runQuestion(quiz, question));
    const reset = button('Reset Code', () => {
      quiz.answers.delete(id);
      editor.value = question.starterCode;
      editor.scrollTop = editor.scrollLeft = 0;
      syncLines();
      refreshQuizProgress(quiz);
      editor.focus();
    }, 'secondary');
    const refresh = () => {
      const answer = quiz.answers.get(id);
      const running = quiz.running.has(id);
      const [label, kind] = codeStatus(answer, running);
      if (status.textContent !== label) status.textContent = label;
      status.className = `pill ${kind}`;
      const text = running ? 'Running Python tests…' : answer?.stale ? `Output from the previous run:\n\n${answer.output}` :
        answer?.output || 'Test output will appear here.';
      if (output.textContent !== text) output.textContent = text;
      run.disabled = reset.disabled = running || quiz.submitting;
    };
    const syncScroll = () => { gutter.scrollTop = editor.scrollTop; };
    let lineCount = 0;
    function syncLines() {
      const count = editor.value.split('\n').length;
      if (lineCount !== count) numbers.textContent = Array.from({ length: count }, (_, i) => i + 1).join('\n');
      lineCount = count;
      syncScroll();
    }
    function recordEdit() {
      const previous = quiz.answers.get(id);
      if (previous?.code !== editor.value) {
        quiz.answers.set(id, { passed: false, output: '', ran: false, error: '', ...previous,
          code: editor.value, stale: Boolean(previous?.ran) });
      }
      syncLines();
      refreshQuizProgress(quiz);
    }
    editor.addEventListener('input', recordEdit);
    editor.addEventListener('scroll', syncScroll);
    let letTabLeave = false;
    editor.addEventListener('blur', () => { letTabLeave = false; });
    editor.addEventListener('keydown', event => {
      if (event.isComposing || editor.readOnly) return;
      if (event.key === 'Escape') {
        letTabLeave = true;
        return;
      }
      if (event.key === 'Tab' && letTabLeave) return;
      letTabLeave = false;
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        if (!run.disabled) runQuestion(quiz, question);
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'Tab') {
        event.preventDefault();
        indentEditor(editor, event.shiftKey);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const { selectionStart: start, selectionEnd: end, value } = editor;
        const line = value.slice(0, start).split('\n').at(-1);
        const indent = line.match(/^[ \t]*/)[0] + (line.trimEnd().endsWith(':') ? '    ' : '');
        editor.setRangeText(`\n${indent}`, start, end, 'end');
      } else return;
      recordEdit();
    });
    quiz.refreshEditor = refresh;
    syncLines();
    refresh();
    return el('div', { class: 'python-editor' }, el('label', { for: editor.id }, 'Your Python code'),
      el('div', { class: 'editor-frame' }, gutter, editor),
      el('p', { id: 'editor-hint', class: 'keyboard-hint muted' }, 'Tab / Shift+Tab to indent / outdent, Ctrl/⌘ + Enter to run tests. Press Esc then Tab to leave the editor.'),
      el('div', { class: 'editor-toolbar' }, run, reset, status), output);
  }

  function renderQuiz() {
    const quiz = state.quiz;
    const { questions, answers, index, retry, sectionId, submitting } = quiz;
    const question = currentQuestion();
    const selected = answers.get(question.id);
    const isCode = getQuestionKind(question) === 'code';
    const count = answeredCount(quiz);
    const last = index === questions.length - 1;
    quiz.refreshEditor = null;
    const dots = questions.map((item, position) => {
      const answered = isAnswered(quiz, item);
      return button(String(position + 1), () => moveTo(position), `dot ${answered ? 'answered' : ''}`, {
        'aria-label': `Question ${position + 1}: ${answered ? 'answered' : 'unanswered'}`,
        'aria-current': index === position ? 'step' : null, 'data-question-dot': '', disabled: submitting ? '' : null
      });
    });
    return [breadcrumb(true), el('div', { class: 'quiz-heading' }, el('p', { class: 'eyebrow' }, retry ? 'Retry missed questions' : sectionId ? 'Section practice' : 'Full module quiz'),
      el('h1', { id: 'view-title', tabindex: '-1' }, state.module.title)), referenceBar(question),
      el('section', { class: 'panel quiz-progress', 'aria-label': 'Quiz progress' },
        el('div', { class: 'spread' }, el('strong', { id: 'question-position' }, `Question ${index + 1} of ${questions.length}`),
          el('span', { id: 'answered-count', class: 'muted' }, `${count} answered`)),
        meter(index + 1, questions.length, 'Current question position'),
        el('nav', { class: 'dots', 'aria-label': 'Jump to question' }, dots),
        el('p', { class: 'dot-key muted' }, el('span', { class: 'answered-key' }, 'Answered'), el('span', {}, 'Unanswered'))),
      el('section', { class: 'panel question-card', 'aria-labelledby': 'question-title' },
        el('div', { class: 'question-meta' }, pill(question.sectionTitle, 'accent'), isCode ? pill('Code Editor') : null),
        el('h2', { id: 'question-title', tabindex: '-1', 'aria-describedby': 'question-position' }, question.prompt), codeBlock(question.code),
        isCode ? renderCodeEditor(quiz, question) : el('div', { class: 'options', role: 'group', 'aria-label': 'Choose an answer' }, question.options.map((option, i) =>
          button(el('span', { class: 'option-body' }, el('span', { class: 'letter' }, letters[i]), el('span', {}, option)),
            () => chooseAnswer(i), 'option', { 'aria-pressed': i === selected, 'data-answer': i, disabled: submitting ? '' : null }))),
        isCode ? null : el('p', { class: 'keyboard-hint muted' }, 'Keyboard: press 1 to 4 or A to D to choose an option.'),
        submitting ? el('p', { id: 'submit-status', role: 'status', tabindex: '-1', class: 'muted' }, 'Running Python tests…') : null,
        el('div', { class: 'quiz-actions' },
          button('Previous', () => moveTo(index - 1), 'secondary', { disabled: index === 0 || submitting ? '' : null }),
          last ? null : button('Submit early', requestSubmit, 'text', { id: 'submit-early', hidden: count || submitting ? null : '', disabled: submitting ? '' : null }),
          last ? button('Submit Quiz', requestSubmit, '', { disabled: submitting ? '' : null }) :
            button('Next', () => moveTo(index + 1), '', { disabled: submitting ? '' : null })))];
  }

  function requestSubmit() {
    if (state.quiz.submitting) return;
    const unanswered = state.quiz.questions.length - answeredCount(state.quiz);
    if (!unanswered) {
      submitQuiz();
      return;
    }
    const dialog = el('dialog', { 'aria-labelledby': 'submit-title' },
      el('h2', { id: 'submit-title' }, 'Submit with unanswered questions?'),
      el('p', { class: 'muted' }, `${unanswered} ${unanswered === 1 ? 'question is' : 'questions are'} unanswered. Unanswered questions count as missed.`),
      el('div', { class: 'dialog-actions' },
        button('Keep working', () => dialog.close(), 'secondary', { autofocus: '' }),
        button('Submit Quiz', () => { dialog.close(); submitQuiz(); })));
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    app.append(dialog);
    dialog.showModal();
  }

  async function submitQuiz() {
    const quiz = state.quiz;
    if (quiz.submitting) return;
    const pending = question => {
      if (getQuestionKind(question) !== 'code') return false;
      const answer = quiz.answers.get(question.id);
      return answer?.stale || (!answer?.ran && isEdited(question, answer));
    };
    if (quiz.running.size || quiz.questions.some(pending)) {
      quiz.submitting = true;
      try {
        render('#submit-status', true);
        await Promise.all(quiz.running.values());
        for (const question of quiz.questions) {
          if (state.view !== 'quiz' || state.quiz !== quiz) break;
          if (pending(question)) await runQuestion(quiz, question);
        }
      } finally {
        quiz.submitting = false;
        // Keep the quiz usable if submission failed or the learner navigated away mid-run.
        if (state.view === 'quiz' && state.quiz === quiz) render();
      }
    }
    if (state.view !== 'quiz' || state.quiz !== quiz) return;
    state.result = gradeQuiz(quiz.questions, quiz.answers);
    const { sectionId, retry } = quiz;
    state.saved = progress.saveResult(state.course.id, state.module.id, { sectionId, retry }, state.result);
    state.filter = 'all';
    show('results');
  }

  function optionLabel(question, index) {
    return index === null ? 'No answer selected' : `${letters[index]}. ${question.options[index]}`;
  }

  function reviewCode(question, answer) {
    return [el('h4', {}, 'Submitted code'),
      codeBlock(answer?.code) || el('p', { class: 'muted' }, 'No code submitted.'),
      answer?.output ? el('pre', { class: 'test-console', tabindex: '0', 'aria-label': 'Python test output' }, answer.output) : null,
      el('h4', {}, 'Reference solution'), codeBlock(question.solution)];
  }

  function renderReview(result) {
    const filters = [['all', 'All'], ['missed', 'Missed only'], ['correct', 'Correct']];
    const cards = result.details.map((detail, index) => ({ ...detail, number: index + 1 })).filter(detail =>
      state.filter === 'all' || (state.filter === 'correct' ? detail.isCorrect : !detail.isCorrect));
    return el('section', { class: 'stack', 'aria-labelledby': 'review-title' },
      el('div', { class: 'spread' }, el('h2', { id: 'review-title' }, 'Review your answers'),
        el('div', { class: 'filter-buttons', role: 'group', 'aria-label': 'Filter review' }, filters.map(([value, label]) =>
            button(label, () => { state.filter = value; render(`[data-filter="${value}"]`, true); }, 'filter',
            { 'aria-pressed': value === state.filter, 'data-filter': value })))),
      cards.length ? cards.map(({ question, kind, selectedIndex, codeAnswer, isCorrect, number }) =>
        el('article', { class: 'panel review-card' },
          el('div', { class: 'review-meta' }, pill(`Question ${number}`),
            kind === 'code' ? pill(...codeStatus(codeAnswer)) :
              pill(isCorrect ? 'Correct' : selectedIndex === null ? 'Unanswered' : 'Missed', isCorrect ? 'success' : 'warning'),
            el('span', { class: 'muted' }, question.sectionTitle)),
          el('h3', {}, question.prompt), codeBlock(question.code),
          kind === 'code' ? reviewCode(question, codeAnswer) : el('dl', { class: 'answer-summary' },
            el('dt', {}, 'Your answer'), el('dd', {}, optionLabel(question, selectedIndex)),
            el('dt', {}, 'Right answer'), el('dd', {}, optionLabel(question, question.correctIndex))),
          el('p', {}, question.explanation), referenceLink(question.reference))) :
        el('p', { class: 'panel empty-state' }, state.filter === 'missed' ? 'No missed questions. Nice work!' : 'No correct answers in this attempt yet.'));
  }

  function renderResults() {
    const result = state.result;
    const missed = getMissedQuestions(result);
    const sectionId = state.quiz.sectionId;
    const tier = !missed.length ? 'Perfect score. You got every question right!' :
      result.percentage >= 75 ? 'Strong work. Review the few concepts that didn\u2019t stick yet.' :
        result.percentage >= 50 ? 'Good progress. Use the explanations to clear up any confusion.' :
          'You\u2019ve found what to practice next. Start with the explanations, then try again.';
    return [breadcrumb(true), hero('Quiz complete', 'Your results', state.module.title),
      el('section', { class: 'panel score-panel', 'aria-label': 'Quiz score' },
        el('div', { class: 'spread' }, el('p', { class: 'eyebrow' }, state.quiz.retry ? 'Missed-question retry' : sectionId ? 'Section score' : 'Full module score'),
          pill(state.saved ? 'Saved to this browser' : 'Storage unavailable')),
        el('div', { class: 'score-numbers' }, el('strong', {}, `${result.correct} / ${result.total}`), pill(`${result.percentage}%`, 'accent')),
        el('p', {}, tier), el('p', { class: 'muted' }, `${result.answered} of ${result.total} answered.`)),
      el('section', { class: 'panel section-scores', 'aria-labelledby': 'section-scores-title' },
        el('h2', { id: 'section-scores-title' }, 'Section breakdown'),
        Object.values(result.bySection).map(section => el('div', { class: 'section-score' },
          el('div', { class: 'spread' }, el('strong', {}, section.title), el('span', {}, `${section.correct} / ${section.total} (${section.percentage}%)`)),
          meter(section.correct, section.total, section.title)))),
      el('div', { class: 'result-actions' },
        missed.length ? button('Retry Missed Questions', () => startQuiz(sectionId, missed)) : null,
        button('Retake Quiz', () => startQuiz(sectionId), 'secondary'),
        button('Back to Module', () => show('module'), 'secondary'),
        button('Course Catalog', () => show('catalog'), 'text')),
      renderReview(result)];
  }

  const views = { catalog: renderCatalog, module: renderModule, quiz: renderQuiz, results: renderResults };

  function render(focusTarget, preventScroll = false) {
    const attempted = catalog.courses.reduce((count, course) => count + course.modules.filter(mod =>
      mod.status === 'active' && progress.getModuleProgress(course.id, mod.id)?.latest).length, 0);
    headerProgress.textContent = attempted ? `${attempted} ${attempted === 1 ? 'module' : 'modules'} practiced` : 'No quizzes submitted yet';
    app.replaceChildren(...views[state.view]());
    if (focusTarget) app.querySelector(focusTarget)?.focus({ preventScroll });
  }

  function show(view) {
    state.view = view;
    render('#view-title');
    window.scrollTo(0, 0);
  }

  const errors = validateCatalog(catalog);
  if (errors.length) {
    console.error('Invalid course catalog:', errors);
    app.append(hero('Course catalog', 'The catalog could not load', 'There is a problem with the course data. Check the browser console for details.'));
    return;
  }

  document.getElementById('catalog-link').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    show('catalog');
  });

  document.addEventListener('keydown', event => {
    if (state.view !== 'quiz' || state.quiz.submitting || getQuestionKind(currentQuestion()) === 'code' ||
        event.ctrlKey || event.metaKey || event.altKey || event.repeat ||
        event.isComposing || app.querySelector('dialog[open]') ||
        event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    const key = event.key.toUpperCase();
    if (!/^[A-D1-4]$/.test(key)) return;
    event.preventDefault();
    chooseAnswer(/[1-4]/.test(key) ? Number(key) - 1 : letters.indexOf(key));
  });

  render();
})();
