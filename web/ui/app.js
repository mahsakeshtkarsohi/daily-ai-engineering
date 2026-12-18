(function () {
  'use strict';

  setupTheme();

  const catalog = window.QUIZ_CATALOG;
  const { getQuestionKind, getModuleQuestions, summarizeSections, gradeQuiz, getMissedQuestions, validateCatalog } = window.QuizEngine;
  const python = window.PythonRunner;
  const RUNNER_MISSING = 'Python execution is unavailable because the Python runner failed to load. Reload the page to try again.';
  const app = document.getElementById('app');
  const headerProgress = document.getElementById('header-progress');
  const headerActions = document.getElementById('header-actions');
  const letters = 'ABCD';
  const progress = window.QuizStorage.createProgressStore();
  const recordId = module => module.recordId ?? module.id;
  const moduleProgress = (course, module) => progress.getModuleProgress(course.id, recordId(module));
  // A missing or blocked leaderboard script must not break Results or Leaderboard.
  const LEADERBOARD_UNAVAILABLE = 'The shared leaderboard is not configured.';
  const leaderboard = window.QuizLeaderboard ?? {
    isConfigured: () => false,
    submitScore: async () => ({ ok: false, error: LEADERBOARD_UNAVAILABLE }),
    fetchLeaderboard: async () => ({ ok: false, entries: [], error: LEADERBOARD_UNAVAILABLE }),
  };
  const leaderboardModules = catalog.courses.flatMap(course => course.status === 'active'
    ? course.modules.filter(module => module.status === 'active').map(module => ({ course, module })) : []);
  const state = {
    view: 'catalog', course: null, module: null, section: null, quiz: null, result: null, filter: 'all',
    resultOwner: null, share: null,
    leaderboard: { courseId: '', moduleId: '', scope: 'full', status: 'idle', entries: [], error: '' },
  };

  function setupTheme() {
    const root = document.documentElement;
    const buttons = document.querySelectorAll('#theme-switcher button[data-theme-value]');
    const preference = window.matchMedia?.('(prefers-color-scheme: dark)');
    const applyTheme = theme => {
      const resolved = theme === 'dark' || (theme === 'system' && preference?.matches) ? 'dark' : 'light';
      root.dataset.theme = theme;
      root.dataset.resolvedTheme = resolved;
      root.style.colorScheme = resolved;
      for (const button of buttons) {
        button.setAttribute('aria-pressed', String(button.dataset.themeValue === theme));
      }
    };
    const onPreferenceChange = () => {
      if (root.dataset.theme === 'system') applyTheme('system');
    };

    const initialTheme = root.dataset.theme;
    applyTheme(initialTheme === 'dark' || initialTheme === 'light' ? initialTheme : 'system');
    if (preference?.addEventListener) preference.addEventListener('change', onPreferenceChange);
    else preference?.addListener?.(onPreferenceChange);

    for (const button of buttons) {
      button.addEventListener('click', () => {
        const theme = button.dataset.themeValue;
        applyTheme(theme);
        try {
          localStorage.setItem('dailyAiEngineering.theme.v1', theme);
        } catch { /* Theme still applies for this page. */ }
      });
    }
  }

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

  const activeGraphs = [];
  let activeEditor = null;
  let mountEditor = null;
  let refreshEditor = null;

  function showModule(course, module) {
    state.course = course;
    state.module = module;
    state.section = null;
    show('module');
  }

  function getBestPercent(best) {
    if (best?.full) return best.full.percentage;
    const scores = Object.values(best ?? {}).map(score => score.percentage);
    return scores.length ? Math.max(...scores) : null;
  }

  function graphStatus(active, best) {
    return !active ? 'coming-soon' : best === 100 ? 'complete' : best != null ? 'practiced' : 'active';
  }

  function addTiers(items) {
    const byId = new Map(items.map(item => [item.id, item]));
    const tiers = new Map();
    function tierOf(item) {
      if (!tiers.has(item.id)) tiers.set(item.id, Math.max(0, ...(item.prerequisites ?? []).map(id => tierOf(byId.get(id)) + 1)));
      return tiers.get(item.id);
    }
    return items.map(item => ({ ...item, tier: tierOf(item), prerequisites: item.prerequisites ?? [] }));
  }

  function roadmapPanel(id, title, description, nodes, onOpen) {
    const host = el('div', { class: 'graph-scroll' });
    activeGraphs.push(window.RoadmapGraph.mount(host, { nodes, label: title, onOpen }));
    const titleId = `${id}-title`;
    return el('section', { id, class: 'panel roadmap-panel', 'aria-labelledby': titleId }, el('h2', { id: titleId }, title),
      el('p', { class: 'muted' }, description), host);
  }

  function renderCatalog() {
    const active = catalog.courses.filter(course => course.status === 'active');
    const nodes = [];
    const cards = [];
    for (const course of active) {
      const modules = course.modules.filter(module => module.status === 'active');
      const moduleIds = new Set(modules.map(module => module.id));
      nodes.push({ id: course.id, prerequisites: (course.prerequisites ?? []).filter(id => active.some(item => item.id === id)),
        title: course.title, subtitle: `${modules.length} ${modules.length === 1 ? 'module' : 'modules'}`, status: 'active',
        open: () => {
          if (modules.length === 1) showModule(course, modules[0]);
          else {
            const heading = document.getElementById(`course-${course.id}`);
            if (!heading) return;
            const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
            heading.focus({ preventScroll: true });
            heading.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'instant' : 'smooth' });
            if (!reducedMotion) heading.animate?.([
              { backgroundColor: 'var(--accent-soft)' }, { backgroundColor: 'transparent' }
            ], { duration: 1200, easing: 'ease-out' });
          }
        } });
      const moduleCards = modules.map(module => {
        const saved = moduleProgress(course, module);
        const best = getBestPercent(saved?.best);
        const questions = getModuleQuestions(module);
        const code = questions.filter(question => getQuestionKind(question) === 'code').length;
        const open = () => showModule(course, module);
        const prerequisites = (module.prerequisites ?? []).filter(id => moduleIds.has(id));
        nodes.push({ id: module.id, prerequisites: prerequisites.length ? prerequisites : [course.id],
          title: module.title, subtitle: `${questions.length} questions · ${code} coding exercises`,
          best, status: graphStatus(true, best), open });
        return el('li', { class: 'module-row' },
          el('div', {}, el('h3', {}, module.title), el('p', { class: 'muted' }, module.description)),
          el('div', { class: 'module-actions' },
            pill(bestScoreLabel(saved?.best), 'accent'),
            pill(saved?.latest ? `Last attempt: ${saved.latest.percentage}%` : 'No attempts yet'),
            button('Open Module', open)));
      });
      const headingId = `course-${course.id}`;
      cards.push(el('section', { class: 'panel', 'aria-labelledby': headingId },
        el('h2', { id: headingId, tabindex: '-1' }, modules.length === 1 ? 'Module 1' : `${course.title} modules`),
        el('ul', { class: 'module-list' }, moduleCards)));
    }
    return [
      hero('Learning catalog', 'Daily AI Engineering', 'Build Python APIs with FastAPI: start with type hints and Pydantic, then practice sync and async concurrency.'),
      roadmapPanel('course-roadmap', 'Course Roadmap', 'Select a course or module to start learning.',
        addTiers(nodes), node => node.open()),
      ...cards,
    ];
  }

  function renderModule() {
    const all = getModuleQuestions(state.module);
    const codeCount = all.filter(question => getQuestionKind(question) === 'code').length;
    const sections = summarizeSections(all);
    const best = moduleProgress(state.course, state.module)?.best;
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
    const moduleNumber = state.module.id.match(/^module-(\d+)$/)?.[1];
    const sectionGraph = state.module.sectionGraph?.map(node => {
      const section = sections.find(section => section.id === node.id);
      const code = all.filter(question => question.sectionId === node.id && getQuestionKind(question) === 'code').length;
      const score = best?.[`section:${node.id}`]?.percentage ?? null;
      return { ...node, title: section.title.replace(/^Section \d+: /, ''), subtitle: `${section.total} Qs · ${code} Code`,
        best: score, status: graphStatus(true, score) };
    });
    return [breadcrumb(), hero(state.course.title, state.module.title, state.module.description), referenceBar(),
      ...(sectionGraph ? [roadmapPanel('section-roadmap', 'Section Skill Tree',
        'Select any section to start practicing. The arrows are a suggested learning order, not a requirement.', sectionGraph, node => startQuiz(node.id))] : []),
      el('section', { class: 'panel start-panel', 'aria-labelledby': 'start-title' },
        el('h2', { id: 'start-title' }, 'Choose what to practice'),
        el('p', { class: 'muted' }, 'Work through the whole module or review one topic. You\u2019ll see your score and explanations only after you submit.'),
        el('div', { class: 'start-grid' },
          el('div', { class: 'start-choice' }, el('h3', {}, 'Full module'),
            el('p', { class: 'muted' }, `${sections.length} sections \u00b7 ${all.length} questions`),
            codeCount ? el('p', {}, pill(`${codeCount} hands-on coding ${codeCount === 1 ? 'exercise' : 'exercises'}`, 'accent')) : null,
            button(`Start full ${moduleNumber ? `Module ${moduleNumber}` : 'module'} (${all.length} questions)`, () => startQuiz(null))),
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
    refreshEditor?.();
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
      quiz.answers.set(id, { code, passed: false, output: RUNNER_MISSING, ran: true, stale: false, error: RUNNER_MISSING,
        testResult: { passed: false, summary: 'Python runner unavailable.', error: RUNNER_MISSING } });
      refreshQuizProgress(quiz);
      return Promise.resolve();
    }
    const run = python.runCodeTests(code, question.testCode, { packages: question.packages }).then(result => {
      const current = quiz.answers.get(id)?.code ?? question.starterCode;
      const output = [result.summary, result.stdout && `stdout:\n${result.stdout.trimEnd()}`,
        result.stderr && `stderr:\n${result.stderr.trimEnd()}`, result.error].filter(Boolean).join('\n\n');
      quiz.answers.set(id, { code: current, passed: result.passed, output, ran: true, stale: current !== code, error: result.error, testResult: result });
    }).finally(() => {
      quiz.running.delete(id);
      refreshQuizProgress(quiz);
    });
    quiz.running.set(id, run);
    refreshQuizProgress(quiz);
    return run;
  }

  function renderCodeEditor(quiz, question) {
    const host = el('div', { class: 'editor-pane' });
    const id = question.id;
    mountEditor = () => {
      const editor = window.CodeEditor.mount(host, {
        value: quiz.answers.get(id)?.code ?? question.starterCode,
        filename: question.filename,
        readOnly: quiz.submitting,
        onChange(code) {
          const previous = quiz.answers.get(id);
          if (code !== (previous?.code ?? question.starterCode)) {
            quiz.answers.set(id, { passed: false, output: '', ran: false, error: '', ...previous,
              code, stale: Boolean(previous?.ran) });
          }
          refreshQuizProgress(quiz);
        },
        onRun: () => runQuestion(quiz, question),
        onReset() {
          quiz.answers.delete(id);
          editor.setValue(question.starterCode);
          refreshQuizProgress(quiz);
          editor.focus();
        }
      });
      activeEditor = editor;
      refreshEditor = () => {
        const answer = quiz.answers.get(id);
        const running = quiz.running.has(id);
        editor.setStatus(...codeStatus(answer, running));
        editor.setRunning(running);
        editor.setOutput(answer?.testResult, { running, stale: answer?.stale });
      };
      refreshEditor();
    };
    return host;
  }

  function renderCodeProblem(question) {
    const examples = question.examples ?? [];
    const references = question.references?.filter(ref => ref?.title && /^https:\/\/[^\s/]+/.test(ref.url));
    return el('div', { class: 'problem-pane' },
      el('div', { class: 'question-meta' }, pill(question.sectionTitle, 'accent'),
        question.difficulty ? pill(question.difficulty, `difficulty-${question.difficulty.toLowerCase()}`) : null, pill('Code')),
      el('h2', { id: 'question-title', tabindex: '-1', 'aria-describedby': 'question-position' }, question.prompt), codeBlock(question.code),
      examples.length ? el('div', { class: 'problem-examples' }, examples.map((example, i) =>
        el('section', { class: 'example-card', 'aria-labelledby': `example-${i}` }, el('h3', { id: `example-${i}` }, `Example ${i + 1}`),
          el('dl', {}, el('dt', {}, 'Input:'), el('dd', {}, el('code', {}, example.input)),
            el('dt', {}, 'Output:'), el('dd', {}, el('code', {}, example.output)),
            example.explanation ? el('dt', {}, 'Explanation:') : null, example.explanation ? el('dd', {}, example.explanation) : null)))) : null,
      question.constraints?.length ? el('section', { class: 'problem-constraints' }, el('h3', {}, 'Constraints'),
        el('ul', { class: 'constraints-list' }, question.constraints.map(constraint => el('li', {}, constraint)))) : null,
      el('aside', { class: 'problem-reference', 'aria-label': 'Reference' }, el('strong', {}, 'Docs: '),
        el('span', { class: 'reference-links' }, (references?.length ? references : [question.reference]).map(referenceLink))));
  }

  function renderQuiz() {
    const quiz = state.quiz;
    const { questions, answers, index, retry, sectionId, submitting } = quiz;
    const question = currentQuestion();
    const selected = answers.get(question.id);
    const isCode = getQuestionKind(question) === 'code';
    const count = answeredCount(quiz);
    const last = index === questions.length - 1;
    const dots = questions.map((item, position) => {
      const answered = isAnswered(quiz, item);
      return button(String(position + 1), () => moveTo(position), `dot ${answered ? 'answered' : ''}`, {
        'aria-label': `Question ${position + 1}: ${answered ? 'answered' : 'unanswered'}`,
        'aria-current': index === position ? 'step' : null, 'data-question-dot': '', disabled: submitting ? '' : null
      });
    });
    return [breadcrumb(true), el('div', { class: 'quiz-heading' }, el('p', { class: 'eyebrow' }, retry ? 'Retry missed questions' : sectionId ? 'Section practice' : 'Full module quiz'),
      el('h1', { id: 'view-title', tabindex: '-1' }, state.module.title)), ...(isCode ? [] : [referenceBar(question)]),
      el('section', { class: 'panel quiz-progress', 'aria-label': 'Quiz progress' },
        el('div', { class: 'spread' }, el('strong', { id: 'question-position' }, `Question ${index + 1} of ${questions.length}`),
          el('span', { id: 'answered-count', class: 'muted' }, `${count} answered`)),
        meter(index + 1, questions.length, 'Current question position'),
        el('nav', { class: 'dots', 'aria-label': 'Jump to question' }, dots),
        el('p', { class: 'dot-key muted' }, el('span', { class: 'answered-key' }, 'Answered'), el('span', {}, 'Unanswered'))),
      el('section', { class: isCode ? 'code-workspace' : 'panel question-card', 'aria-labelledby': 'question-title' },
        isCode ? el('div', { class: 'leetcode-split' }, renderCodeProblem(question), renderCodeEditor(quiz, question)) :
          [el('div', { class: 'question-meta' }, pill(question.sectionTitle, 'accent')),
            el('h2', { id: 'question-title', tabindex: '-1', 'aria-describedby': 'question-position' }, question.prompt), codeBlock(question.code),
            el('div', { class: 'options', role: 'group', 'aria-label': 'Choose an answer' }, question.options.map((option, i) =>
              button(el('span', { class: 'option-body' }, el('span', { class: 'letter' }, letters[i]), el('span', {}, option)),
                () => chooseAnswer(i), 'option', { 'aria-pressed': i === selected, 'data-answer': i, disabled: submitting ? '' : null }))),
            el('p', { class: 'keyboard-hint muted' }, 'Keyboard: press 1 to 4 or A to D to choose an option.')],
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
    state.resultOwner = progress.getActiveUser();
    state.saved = progress.saveResult(state.course.id, recordId(state.module), { sectionId, retry }, state.result);
    state.share = { status: 'idle', message: '', username: state.resultOwner.isGuest ? '' : state.resultOwner.name };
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

  function renderHeader() {
    const user = progress.getActiveUser();
    const attempted = leaderboardModules.filter(({ course, module }) =>
      moduleProgress(course, module)?.latest).length;
    headerProgress.textContent = attempted ? `${attempted} ${attempted === 1 ? 'module' : 'modules'} practiced` : 'No quizzes submitted yet';
    headerActions.replaceChildren(
      button(user.isGuest ? 'Guest (private)' : `User: ${user.name}`, openProfileDialog, 'header-button',
        { id: 'profile-button', 'aria-haspopup': 'dialog' }),
      button('Leaderboard', () => openLeaderboard(), 'header-button',
        { 'aria-current': state.view === 'leaderboard' ? 'page' : null }));
  }

  function openProfileDialog() {
    const user = progress.getActiveUser();
    const username = el('input', {
      type: 'text', id: 'profile-name', autocomplete: 'off', spellcheck: 'false', autofocus: '',
      'aria-describedby': 'profile-name-hint profile-message',
    });
    const message = el('p', { id: 'profile-message', class: 'field-message', role: 'status' });
    let resetView = false;

    function resetToCatalog() {
      // Invalidate immediately, including grading waiting for a Python run.
      state.quiz = state.result = state.resultOwner = state.share = null;
      resetView = true;
      show('catalog');
    }

    function switchUser(rawName) {
      const switched = progress.setActiveUser(rawName);
      if (!switched.ok) {
        message.textContent = switched.error;
        username.setAttribute('aria-invalid', 'true');
        username.focus();
        return;
      }
      dialog.close();
      if (switched.user.key !== user.key) resetToCatalog();
    }

    const users = progress.listUsers().sort((a, b) => a.name.localeCompare(b.name));
    const form = el('form', { class: 'profile-form' },
      el('label', { for: 'profile-name' }, 'Local username'), username,
      el('small', { id: 'profile-name-hint', class: 'muted' }, 'Use 2–24 characters. Leave blank to switch to Guest.'),
      el('button', { type: 'submit', class: 'button' }, 'Use this username'));
    form.addEventListener('submit', event => {
      event.preventDefault();
      switchUser(username.value);
    });
    username.addEventListener('input', () => {
      username.removeAttribute('aria-invalid');
      message.textContent = '';
    });
    const display = user.isGuest ? 'Guest' : user.name;
    const dialog = el('dialog', { class: 'profile-dialog', 'aria-labelledby': 'profile-title', 'aria-describedby': 'profile-privacy' },
      el('h2', { id: 'profile-title' }, 'Local quiz profiles'),
      el('p', { id: 'profile-privacy', class: 'muted' }, 'Scores stay separate by username in this browser unless you post them. These profiles are not password-protected: anyone using this browser profile can switch between them.'),
      el('p', {}, 'Active profile: ', el('strong', {}, display)),
      form, message,
      users.length ? el('div', { class: 'profile-switcher' }, el('h3', {}, 'Profiles in this browser'),
        el('ul', { class: 'profile-list' }, users.map(profile => el('li', {},
          profile.key === user.key ? el('span', {}, `${profile.name} (active)`) :
            button(profile.name, () => switchUser(profile.name), 'secondary'))))) : null,
      el('div', { class: 'dialog-actions' },
        !user.isGuest ? button('Switch to Guest', () => switchUser(null), 'secondary') : null,
        button('Clear Local Progress', event => {
          if (!window.confirm(`Clear local quiz progress for ${display}? Public leaderboard posts will not be removed.`)) return;
          if (progress.clearActiveUserProgress()) {
            dialog.close();
            resetToCatalog();
          } else {
            resetToCatalog();
            message.textContent = 'Progress cleared for this session only. This browser did not save the change.';
            event.currentTarget.disabled = true;
          }
        }, 'secondary'),
        button('Close', () => dialog.close(), 'text')));
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (resetView) {
        app.querySelector('#view-title')?.focus();
      } else {
        document.getElementById('profile-button')?.focus();
      }
    }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
  }

  const scopeFor = sectionId => sectionId == null ? 'full' : `section:${sectionId}`;
  const setupHint = () => el('p', { class: 'leaderboard-note' },
    'The shared leaderboard is not set up. Set the Supabase URL and public anon key in ',
    el('code', {}, 'web/quiz/leaderboard-config.js'), ' to enable it.');

  function renderSharePanel() {
    const share = state.share;
    const configured = leaderboard.isConfigured();
    const retry = state.quiz.retry;
    const resultScope = scopeFor(state.quiz.sectionId);
    const view = button('View Leaderboard', () => openLeaderboard(state.course.id, state.module.id, resultScope), 'secondary');
    const username = el('input', {
      type: 'text', id: 'share-name', value: share.username, autocomplete: 'off', spellcheck: 'false',
      'aria-describedby': 'share-message', disabled: share.status === 'posting' || share.status === 'posted' ? '' : null,
    });
    const message = el('p', { id: 'share-message', class: 'field-message', role: 'status' }, share.message);
    const post = button(share.status === 'posted' ? 'Posted' : 'Post to Leaderboard', async () => {
      if (share.status === 'posting' || share.status === 'posted' || retry) return;
      const validated = window.QuizStorage.validateUsername(username.value);
      if (!validated.ok || !validated.username) {
        message.textContent = share.message = validated.error || 'Enter a username to publish your score.';
        username.setAttribute('aria-invalid', 'true');
        username.focus();
        return;
      }
      const { correct, total, percentage } = state.result;
      const { username: name } = validated;
      const entry = { username: name, courseId: state.course.id, moduleId: recordId(state.module),
        scope: resultScope, correct, total, percentage };
      if (progress.getActiveUser().isGuest) {
        // Choose a local profile for future quizzes, without copying Guest's result.
        progress.setActiveUser(name);
        renderHeader();
      }
      share.username = username.value = name;
      share.status = 'posting';
      message.textContent = share.message = 'Posting your score publicly…';
      username.disabled = true;
      post.setAttribute('aria-disabled', 'true');
      const posted = await leaderboard.submitScore(entry);
      share.status = posted.ok ? 'posted' : 'error';
      share.message = posted.ok ? `Score posted publicly as ${name}.` : posted.error;
      // A rerender may have replaced these controls while the request was pending.
      if (state.share !== share || state.view !== 'results') return;
      const visiblePost = app.querySelector('#share-post');
      const visibleName = app.querySelector('#share-name');
      const visibleMessage = app.querySelector('#share-message');
      if (visibleMessage) visibleMessage.textContent = share.message;
      if (visibleName) visibleName.disabled = posted.ok;
      if (visiblePost) {
        visiblePost.textContent = posted.ok ? 'Posted' : 'Post to Leaderboard';
        visiblePost.setAttribute('aria-disabled', String(posted.ok));
      }
    }, '', { id: 'share-post', 'aria-disabled': ['posting', 'posted'].includes(share.status) ? 'true' : null });
    username.addEventListener('input', () => {
      share.username = username.value;
      share.message = message.textContent = '';
      username.removeAttribute('aria-invalid');
    });
    return el('section', { class: 'panel share-panel', 'aria-labelledby': 'share-title' },
      el('h2', { id: 'share-title' }, 'Share to Leaderboard (optional)'),
      el('p', {}, 'Your score is private by default. Post it to the shared leaderboard only if you want others to see it. Posting shares your username and score, not your individual answers.'),
      retry ? el('p', { class: 'leaderboard-note' }, 'Only full-module and section quizzes can be posted. Missed-question retries stay private.') : null,
      !configured ? setupHint() : null,
      !retry && configured ? el('div', { class: 'share-fields' },
        el('label', { for: 'share-name' }, 'Public username'), username,
        progress.getActiveUser().isGuest ? el('small', { class: 'muted' }, 'This will also select that local profile for future quizzes. This result stays saved under Guest.') : null,
        message) : null,
      el('div', { class: 'result-actions' }, !retry && configured ? post : null, view));
  }

  function openLeaderboard(courseId, moduleId, scope) {
    const previous = state.leaderboard;
    const selection = leaderboardModules.find(item => item.course.id === (courseId ?? previous.courseId) &&
      item.module.id === (moduleId ?? previous.moduleId)) ?? leaderboardModules[0];
    if (selection) {
      state.leaderboard = { courseId: selection.course.id, moduleId: selection.module.id,
        scope: scope ?? previous.scope, status: 'idle', entries: [], error: '' };
    }
    show('leaderboard');
    void refreshLeaderboard();
  }

  async function refreshLeaderboard() {
    const old = state.leaderboard;
    if (!leaderboard.isConfigured() || !old.moduleId) return;
    const request = { ...old, status: 'loading', entries: [], error: '' };
    state.leaderboard = request;
    updateLeaderboardResults();
    const module = leaderboardModules.find(item => item.course.id === request.courseId && item.module.id === request.moduleId)?.module;
    const response = await leaderboard.fetchLeaderboard({ ...request, moduleId: module ? recordId(module) : request.moduleId });
    if (state.leaderboard !== request) return;
    request.status = response.ok ? 'ready' : 'error';
    request.entries = response.entries;
    request.error = response.error ?? '';
    updateLeaderboardResults();
  }

  function updateLeaderboardResults() {
    app.querySelector('#leaderboard-results')?.replaceChildren(...leaderboardResults());
  }

  function leaderboardResults() {
    const board = state.leaderboard;
    const status = board.status === 'loading' ? 'Loading scores…' : board.status === 'error' ? board.error :
      board.status === 'ready' && !board.entries.length ? 'No public scores yet for this quiz.' : '';
    if (!board.entries.length) return [el('p', { class: 'muted', role: 'status' }, status)];
    const user = progress.getActiveUser();
    const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
    const columns = ['Rank', 'Username', 'Score', 'Accuracy', 'Posted'];
    return [el('p', { class: 'sr-only', role: 'status' }, `${board.entries.length} ranked scores.`),
      el('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Leaderboard scores' },
        el('table', { class: 'leaderboard-table' },
          el('caption', { class: 'sr-only' }, 'Best public scores for the selected quiz'),
          el('thead', {}, el('tr', {}, columns.map(column => el('th', { scope: 'col' }, column)))),
          el('tbody', {}, board.entries.map((entry, index) => {
            const isCurrent = !user.isGuest && entry.username.toLowerCase() === user.key;
            return el('tr', { class: isCurrent ? 'is-current-user' : null },
              el('td', {}, String(index + 1)),
              el('th', { scope: 'row' }, entry.username, isCurrent ? el('small', {}, ' (you)') : null),
              el('td', {}, `${entry.correct} / ${entry.total}`),
              el('td', {}, `${entry.percentage}%`),
              el('td', {}, el('time', { datetime: entry.created_at }, dateFormat.format(new Date(entry.created_at)))));
          }))))];
  }

  function renderLeaderboard() {
    const board = state.leaderboard;
    const configured = leaderboard.isConfigured();
    const moduleSelect = el('select', { id: 'leaderboard-module' }, leaderboardModules.map(({ course, module }, index) =>
      el('option', { value: String(index) }, `${course.title} — ${module.title}`)));
    const scopeSelect = el('select', { id: 'leaderboard-scope' });
    function setScopes(module, requested) {
      scopeSelect.replaceChildren(el('option', { value: 'full' }, 'Full module quiz'),
        ...summarizeSections(getModuleQuestions(module)).map(section => el('option', { value: scopeFor(section.id) }, section.title)));
      scopeSelect.value = requested;
      if (!scopeSelect.value) scopeSelect.value = 'full';
      state.leaderboard.scope = scopeSelect.value;
    }
    const index = leaderboardModules.findIndex(({ course, module }) => course.id === board.courseId && module.id === board.moduleId);
    if (index >= 0) {
      moduleSelect.value = String(index);
      setScopes(leaderboardModules[index].module, board.scope);
    }
    moduleSelect.addEventListener('change', () => {
      const { course, module } = leaderboardModules[Number(moduleSelect.value)];
      Object.assign(state.leaderboard, { courseId: course.id, moduleId: module.id });
      setScopes(module, 'full');
      void refreshLeaderboard();
    });
    scopeSelect.addEventListener('change', () => {
      state.leaderboard.scope = scopeSelect.value;
      void refreshLeaderboard();
    });
    return [breadcrumb(), hero('Public scores', 'Leaderboard', 'See the best scores learners chose to share for each quiz.'),
      el('section', { class: 'panel leaderboard-panel', 'aria-label': 'Leaderboard filters and results' },
        leaderboardModules.length ? el('div', { class: 'leaderboard-filters' },
          el('div', {}, el('label', { for: 'leaderboard-module' }, 'Module'), moduleSelect),
          el('div', {}, el('label', { for: 'leaderboard-scope' }, 'Quiz'), scopeSelect),
          button('Refresh', () => void refreshLeaderboard(), 'secondary', { disabled: configured ? null : '' })) :
          el('p', { class: 'muted' }, 'No quizzes are available yet.'),
        !configured ? setupHint() : null,
        el('div', { id: 'leaderboard-results' }, ...leaderboardResults()))];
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
          el('div', { class: 'result-actions' },
            pill(state.resultOwner.isGuest ? 'Private (this browser only)' : `Private to ${state.resultOwner.name} (this browser only)`),
            state.saved ? null : pill('Storage unavailable'))),
        el('div', { class: 'score-numbers' }, el('strong', {}, `${result.correct} / ${result.total}`), pill(`${result.percentage}%`, 'accent')),
        el('p', {}, tier), el('p', { class: 'muted' }, `${result.answered} of ${result.total} answered.`)),
      renderSharePanel(),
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

  const views = { catalog: renderCatalog, module: renderModule, quiz: renderQuiz, results: renderResults, leaderboard: renderLeaderboard };

  function render(focusTarget, preventScroll = false) {
    activeEditor?.destroy();
    activeEditor = mountEditor = refreshEditor = null;
    activeGraphs.splice(0).forEach(graph => graph.destroy());
    renderHeader();
    app.classList.toggle('is-code-workspace', state.view === 'quiz' && getQuestionKind(currentQuestion()) === 'code');
    app.replaceChildren(...views[state.view]());
    mountEditor?.();
    mountEditor = null;
    if (focusTarget) app.querySelector(focusTarget)?.focus({ preventScroll });
  }

  function show(view) {
    if (view === 'module' || view === 'catalog') {
      const url = new URL(window.location.href);
      url.hash = view === 'module' ? `/course/${state.course.id}/module/${state.module.id}` : '';
      if (url.href !== window.location.href) window.history.pushState(null, '', url);
    }
    state.view = view;
    render('#view-title');
    window.scrollTo(0, 0);
  }

  function renderRoute(focus = false) {
    const match = window.location.hash.match(/^#\/course\/([^/]+)\/module\/([^/]+)$/);
    const target = match && leaderboardModules.find(({ course, module }) => course.id === match[1] && module.id === match[2]);
    state.course = target?.course ?? null;
    state.module = target?.module ?? null;
    state.section = null;
    state.view = target ? 'module' : 'catalog';
    render(focus ? '#view-title' : undefined);
    if (focus) window.scrollTo(0, 0);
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

  document.querySelector('.skip-link').addEventListener('click', event => {
    event.preventDefault();
    app.focus();
  });
  window.addEventListener('hashchange', () => renderRoute(true));

  document.addEventListener('keydown', event => {
    if (state.view !== 'quiz' || state.quiz.submitting || getQuestionKind(currentQuestion()) === 'code' ||
        event.ctrlKey || event.metaKey || event.altKey || event.repeat ||
        event.isComposing || document.querySelector('dialog[open]') ||
        event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    const key = event.key.toUpperCase();
    if (!/^[A-D1-4]$/.test(key)) return;
    event.preventDefault();
    chooseAnswer(/[1-4]/.test(key) ? Number(key) - 1 : letters.indexOf(key));
  });

  renderRoute();
})();
