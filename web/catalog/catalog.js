(function (root) {
  'use strict';

  const fastapiModule1 = typeof module !== 'undefined' && module.exports
    ? require('./fastapi-module-1.js')
    : root.FASTAPI_MODULE_1;

  const comingSoon = (id, title, description, prerequisites = []) => ({ id, title, description, prerequisites, status: 'coming_soon' });
  const catalog = { courses: [
    {
      id: 'fastapi', prerequisites: ['python-foundations'], title: 'FastAPI & Modern APIs', status: 'active',
      description: 'Build typed, documented Python APIs, starting with the type hints that power FastAPI.',
      modules: [
        fastapiModule1,
        comingSoon('module-2-first-steps', 'Module 2: First Steps & Path/Query Params', 'Define routes and work with values from URLs.', ['module-1-python-types']),
        comingSoon('module-3-request-response', 'Module 3: Request Body & Response Models', 'Validate incoming data and shape what your API returns.', ['module-2-first-steps']),
        comingSoon('module-4-dependencies-auth-testing', 'Module 4: Dependencies, Auth & Testing', 'Share reusable logic, protect routes, and test endpoints.', ['module-3-request-response'])
      ]
    },
    { ...comingSoon('python-foundations', 'Python Foundations for AI', 'Practice Python fundamentals with data-focused exercises.'), modules: [] },
    { ...comingSoon('machine-learning', 'Machine Learning & Deep Learning', 'Learn to train, evaluate, and debug predictive models.', ['python-foundations']), modules: [] },
    { ...comingSoon('llm-engineering', 'LLM & AI Engineering Systems', 'Build and evaluate applications around language models.', ['fastapi', 'machine-learning']), modules: [] }
  ] };

  if (root) root.COURSE_CATALOG = catalog;
  if (typeof module !== 'undefined' && module.exports) module.exports = catalog;
})(typeof window !== 'undefined' ? window : null);
