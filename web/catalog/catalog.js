(function (root) {
  'use strict';

  const fastapiModule1 = typeof module !== 'undefined' && module.exports
    ? require('./fastapi-module-1.js')
    : root.FASTAPI_MODULE_1;
  const fastapiModule2 = typeof module !== 'undefined' && module.exports
    ? require('./fastapi-module-2.js')
    : root.FASTAPI_MODULE_2;

  const catalog = { courses: [
    {
      id: 'fastapi', title: 'FastAPI', status: 'active', prerequisites: [],
      description: 'Build Python APIs with FastAPI.',
      modules: [{
        ...fastapiModule1,
        id: 'module-1', title: 'Python Types & Pydantic',
        // Keep local progress and shared scores on their original record ID.
        recordId: fastapiModule1.id,
      }, {
        ...fastapiModule2,
        id: 'module-2', title: 'Concurrency, Sync & Async',
        recordId: fastapiModule2.id,
      }],
    }
  ] };

  if (root) root.COURSE_CATALOG = root.QUIZ_CATALOG = catalog;
  if (typeof module !== 'undefined' && module.exports) module.exports = catalog;
})(typeof window !== 'undefined' ? window : null);
