(function () {
  'use strict';

  const catalog = window.COURSE_CATALOG;
  const { getModuleQuestions, summarizeSections, gradeQuiz, getMissedQuestions, validateCatalog } = window.QuizEngine;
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
            button(`Start Full ${moduleNumber} (${all.length} questions)`, () => startQuiz(null))),
          el('div', { class: 'start-choice' }, el('label', { for: 'section-select' }, 'Practice a specific section'), select, start)))];
  }

  function startQuiz(sectionId, retryQuestions = null) {
    const questions = retryQuestions || getModuleQuestions(state.module, sectionId);
    if (!questions.length) return;
    state.quiz = { sectionId, questions, retry: retryQuestions !== null, index: 0, answers: new Map() };
    state.result = null;
    show('quiz');
  }

  function currentQuestion() {
    return state.quiz.questions[state.quiz.index];
  }

  function chooseAnswer(index) {
    state.quiz.answers.set(currentQuestion().id, index);
    render(`[data-answer="${index}"]`, true);
  }

  function moveTo(index) {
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

  function renderQuiz() {
    const { questions, answers, index, retry, sectionId } = state.quiz;
    const question = currentQuestion();
    const selected = answers.get(question.id);
    const last = index === questions.length - 1;
    const dots = questions.map((item, position) => {
      const answered = answers.has(item.id);
      return button(String(position + 1), () => moveTo(position), `dot ${answered ? 'answered' : ''}`, {
        'aria-label': `Question ${position + 1}: ${answered ? 'answered' : 'unanswered'}`,
        'aria-current': index === position ? 'step' : null
      });
    });
    return [breadcrumb(true), el('div', { class: 'quiz-heading' }, el('p', { class: 'eyebrow' }, retry ? 'Retry missed questions' : sectionId ? 'Section practice' : 'Full module quiz'),
      el('h1', { id: 'view-title', tabindex: '-1' }, state.module.title)), referenceBar(question),
      el('section', { class: 'panel quiz-progress', 'aria-label': 'Quiz progress' },
        el('div', { class: 'spread' }, el('strong', { id: 'question-position' }, `Question ${index + 1} of ${questions.length}`),
          el('span', { class: 'muted' }, `${answers.size} answered`)),
        meter(index + 1, questions.length, 'Current question position'),
        el('nav', { class: 'dots', 'aria-label': 'Jump to question' }, dots),
        el('p', { class: 'dot-key muted' }, el('span', { class: 'answered-key' }, 'Answered'), el('span', {}, 'Unanswered'))),
      el('section', { class: 'panel question-card', 'aria-labelledby': 'question-title' },
        pill(question.sectionTitle, 'accent'),
        el('h2', { id: 'question-title', tabindex: '-1', 'aria-describedby': 'question-position' }, question.prompt), codeBlock(question.code),
        el('div', { class: 'options', role: 'group', 'aria-label': 'Choose an answer' }, question.options.map((option, i) =>
          button(el('span', { class: 'option-body' }, el('span', { class: 'letter' }, letters[i]), el('span', {}, option)),
            () => chooseAnswer(i), 'option', { 'aria-pressed': i === selected, 'data-answer': i }))),
        el('p', { class: 'keyboard-hint muted' }, 'Keyboard: press 1 to 4 or A to D to choose an option.'),
        el('div', { class: 'quiz-actions' },
          button('Previous', () => moveTo(index - 1), 'secondary', { disabled: index === 0 ? '' : null }),
          answers.size > 0 && !last ? button('Submit early', requestSubmit, 'text') : null,
          last ? button('Submit Quiz', requestSubmit) : button('Next', () => moveTo(index + 1))))];
  }

  function requestSubmit() {
    const unanswered = state.quiz.questions.length - state.quiz.answers.size;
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

  function submitQuiz() {
    state.result = gradeQuiz(state.quiz.questions, state.quiz.answers);
    const { sectionId, retry } = state.quiz;
    state.saved = progress.saveResult(state.course.id, state.module.id, { sectionId, retry }, state.result);
    state.filter = 'all';
    show('results');
  }

  function optionLabel(question, index) {
    return index === null ? 'No answer selected' : `${letters[index]}. ${question.options[index]}`;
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
      cards.length ? cards.map(({ question, selectedIndex, isCorrect, number }) =>
        el('article', { class: 'panel review-card' },
          el('div', { class: 'review-meta' }, pill(`Question ${number}`),
            pill(isCorrect ? 'Correct' : selectedIndex === null ? 'Unanswered' : 'Missed', isCorrect ? 'success' : 'warning'),
            el('span', { class: 'muted' }, question.sectionTitle)),
          el('h3', {}, question.prompt), codeBlock(question.code),
          el('dl', { class: 'answer-summary' },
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
    if (state.view !== 'quiz' || event.ctrlKey || event.metaKey || event.altKey || event.repeat ||
        event.isComposing || app.querySelector('dialog[open]') ||
        event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    const key = event.key.toUpperCase();
    if (!/^[A-D1-4]$/.test(key)) return;
    event.preventDefault();
    chooseAnswer(/[1-4]/.test(key) ? Number(key) - 1 : letters.indexOf(key));
  });

  render();
})();
