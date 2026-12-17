(function (root) {
  'use strict';

  function getQuestionKind(question) {
    return question.kind === 'code' ? 'code' : 'choice';
  }

  function getModuleQuestions(module, sectionId) {
    const questions = module.questions || [];
    return sectionId == null ? [...questions] : questions.filter(question => question.sectionId === sectionId);
  }

  function summarizeSections(questions) {
    const sections = new Map();
    for (const { sectionId, sectionTitle } of questions) {
      const section = sections.get(sectionId) || { id: sectionId, title: sectionTitle, total: 0 };
      section.total++;
      sections.set(sectionId, section);
    }
    return [...sections.values()];
  }

  function gradeQuiz(questions, answersMap) {
    const sections = new Map();
    let answered = 0;
    let correct = 0;
    const details = questions.map(question => {
      const value = answersMap instanceof Map ? answersMap.get(question.id) :
        answersMap && Object.prototype.hasOwnProperty.call(answersMap, question.id) ? answersMap[question.id] : undefined;
      const kind = getQuestionKind(question);
      const selectedIndex = kind === 'choice' && Number.isInteger(value) && value >= 0 && value < question.options.length ? value : null;
      const codeAnswer = kind === 'code' && value && typeof value === 'object' ? value : null;
      const hasAnswer = kind === 'choice' ? selectedIndex !== null : Boolean(codeAnswer && (codeAnswer.ran ||
        (typeof codeAnswer.code === 'string' && codeAnswer.code.trim() !== '' && codeAnswer.code.trim() !== question.starterCode.trim())));
      const isCorrect = kind === 'choice' ? selectedIndex === question.correctIndex : Boolean(codeAnswer?.passed === true && !codeAnswer.stale);
      const section = sections.get(question.sectionId) || {
        title: question.sectionTitle, total: 0, answered: 0, correct: 0, percentage: 0
      };
      sections.set(question.sectionId, section);
      section.total++;
      if (hasAnswer) { answered++; section.answered++; }
      if (isCorrect) { correct++; section.correct++; }
      return { question, kind, selectedIndex, codeAnswer, isCorrect };
    });
    const percentage = (score, total) => total ? Math.round(100 * score / total) : 0;
    for (const section of sections.values()) {
      section.percentage = percentage(section.correct, section.total);
    }
    const bySection = Object.fromEntries(sections);
    return { total: questions.length, answered, correct, percentage: percentage(correct, questions.length), bySection, details };
  }

  function getMissedQuestions(gradeResult) {
    return gradeResult.details.filter(detail => !detail.isCorrect).map(detail => detail.question);
  }

  // Return readable errors; an empty array means the catalog is valid.
  function validateCatalog(catalog) {
    const errors = [];
    const text = value => typeof value === 'string' && value.trim().length > 0;
    const reference = ref => text(ref?.title) && text(ref.url) && /^https:\/\/[^\s/]+/.test(ref.url);
    const statuses = new Set(['active', 'coming_soon']);
    function checkId(item, ids, label) {
      if (!text(item?.id) || ids.has(item.id)) errors.push(`${label}: missing or duplicate ID.`);
      else ids.add(item.id);
    }
    function checkPrerequisites(items, label, tiered = false) {
      const byId = new Map(items.filter(item => text(item?.id)).map(item => [item.id, item]));
      const edges = new Map();
      for (const item of byId.values()) {
        const list = item.prerequisites;
        if (list === undefined && !tiered) continue;
        if (!Array.isArray(list) || ![...list].every(text) || new Set(list).size !== list.length) {
          errors.push(`${label}/${item.id}: prerequisites must be an array of distinct IDs.`);
          continue;
        }
        edges.set(item.id, list);
        for (const id of list) {
          if (!byId.has(id) || id === item.id) errors.push(`${label}/${item.id}: invalid prerequisite ${id}.`);
          else if (tiered && byId.get(id).tier >= item.tier) {
            errors.push(`${label}/${item.id}: prerequisite ${id} must be in an earlier tier.`);
          }
        }
      }
      const visiting = new Set();
      const visited = new Set();
      function hasCycle(id) {
        if (visiting.has(id)) return true;
        if (visited.has(id)) return false;
        visiting.add(id);
        if ((edges.get(id) || []).some(hasCycle)) return true;
        visiting.delete(id);
        visited.add(id);
        return false;
      }
      if ([...byId.keys()].some(hasCycle)) errors.push(`${label}: prerequisites must not contain cycles.`);
    }
    function checkSectionGraph(graph, sectionTitles, label) {
      if (graph === undefined) return;
      if (!Array.isArray(graph) || !graph.length) {
        errors.push(`${label}: sectionGraph must be a non-empty array.`);
        return;
      }
      const ids = new Set();
      for (const node of graph) {
        checkId(node, ids, `${label} section graph`);
        if (!sectionTitles.has(node?.id) || !Number.isInteger(node?.tier) || node.tier < 0) {
          errors.push(`${label}: section graph nodes need a known section ID and a non-negative integer tier.`);
        }
      }
      checkPrerequisites(graph, `${label} section graph`, true);
    }
    if (!Array.isArray(catalog?.courses) || !catalog.courses.length) return ['Catalog needs at least one course.'];
    checkPrerequisites(catalog.courses, 'Courses');
    const courseIds = new Set();
    for (const course of catalog.courses) {
      checkId(course, courseIds, 'Course');
      if (!text(course?.title) || !statuses.has(course.status)) errors.push('Course needs a title and valid status.');
      if (!Array.isArray(course?.modules) || (course.status === 'active' && !course.modules.length)) {
        errors.push('Course needs a module list; active courses need at least one module.');
        continue;
      }
      checkPrerequisites(course.modules, `${course.id || 'Course'} modules`);
      const moduleIds = new Set();
      for (const mod of course.modules) {
        const label = mod?.id || 'Module';
        checkId(mod, moduleIds, label);
        if (!text(mod?.title) || !statuses.has(mod.status)) errors.push(`${label}: invalid title or status.`);
        if (mod?.status !== 'active') {
          const sections = new Set(Array.isArray(mod?.questions) ? mod.questions.map(question => question?.sectionId) : []);
          checkSectionGraph(mod?.sectionGraph, sections, label);
          continue;
        }
        if (!Array.isArray(mod.references) || !mod.references.length || !mod.references.every(reference)) {
          errors.push(`${label}: missing or invalid module references.`);
        }
        if (!Array.isArray(mod.questions) || !mod.questions.length) {
          errors.push(`${label}: active module needs questions.`);
          continue;
        }
        const questionIds = new Set();
        const sectionTitles = new Map();
        for (const question of mod.questions) {
          const name = `${label}/${question?.id || 'question'}`;
          checkId(question, questionIds, name);
          if (!question) continue;
          const { sectionId, sectionTitle, prompt, code, options, correctIndex, explanation } = question;
          if (!text(sectionId) || !text(sectionTitle) || !text(prompt) || !text(explanation) ||
              (code !== undefined && !text(code))) errors.push(`${name}: missing or invalid question text.`);
          if (sectionTitles.has(sectionId) && sectionTitles.get(sectionId) !== sectionTitle) {
            errors.push(`${name}: inconsistent section title.`);
          }
          sectionTitles.set(sectionId, sectionTitle);
          if (question.kind !== undefined && question.kind !== 'choice' && question.kind !== 'code') {
            errors.push(`${name}: invalid question kind.`);
          }
          const { difficulty, filename, examples, constraints } = question;
          if (difficulty !== undefined && difficulty !== 'Easy' && difficulty !== 'Medium') errors.push(`${name}: invalid difficulty.`);
          if (filename !== undefined && !text(filename)) errors.push(`${name}: invalid filename.`);
          if (examples !== undefined && (!Array.isArray(examples) || !examples.length || ![...examples].every(example =>
            text(example?.input) && text(example.output) && (example.explanation === undefined || text(example.explanation))))) {
            errors.push(`${name}: expected examples with non-empty input and output.`);
          }
          if (constraints !== undefined && (!Array.isArray(constraints) || !constraints.length || ![...constraints].every(text))) {
            errors.push(`${name}: expected non-empty constraint strings.`);
          }
          if (getQuestionKind(question) === 'code') {
            for (const field of ['starterCode', 'testCode', 'solution']) {
              if (!text(question[field])) errors.push(`${name}: missing or invalid ${field}.`);
            }
            if ('options' in question || 'correctIndex' in question) errors.push(`${name}: code questions cannot have options or a correct index.`);
            if (question.packages !== undefined && (!Array.isArray(question.packages) || ![...question.packages].every(text))) {
              errors.push(`${name}: expected a list of non-empty package names.`);
            }
          } else {
            if (!Array.isArray(options) || options.length !== 4 || ![...options].every(text) ||
                new Set(options.map(option => typeof option === 'string' ? option.trim() : option)).size !== 4) {
              errors.push(`${name}: expected four distinct options.`);
            }
            if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) errors.push(`${name}: invalid correct index.`);
          }
          if (!reference(question.reference)) errors.push(`${name}: invalid reference.`);
        }
        checkSectionGraph(mod.sectionGraph, sectionTitles, label);
      }
    }
    return errors;
  }

  const engine = { getQuestionKind, getModuleQuestions, summarizeSections, gradeQuiz, getMissedQuestions, validateCatalog };
  if (root) root.QuizEngine = engine;
  if (typeof module !== 'undefined' && module.exports) module.exports = engine;
})(typeof window !== 'undefined' ? window : null);
