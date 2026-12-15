(function (root) {
  'use strict';

  const storageKey = 'daily-ai-engineering.progress.v1';
  const moduleKey = (courseId, moduleId) => `${courseId}/${moduleId}`;

  function readProgress(storage) {
    try {
      const stored = JSON.parse(storage?.getItem(storageKey));
      return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
    } catch {
      return {};
    }
  }

  function createProgressStore(storage) {
    if (storage === undefined) {
      try {
        storage = root?.localStorage;
      } catch {
        // Access itself can fail, for example when a browser blocks storage.
      }
    }
    let progress = readProgress(storage);

    function getModuleProgress(courseId, moduleId) {
      return progress[moduleKey(courseId, moduleId)];
    }

    function saveResult(courseId, moduleId, { sectionId, retry = false }, result) {
      const key = moduleKey(courseId, moduleId);
      const scope = sectionId == null ? 'full' : `section:${sectionId}`;
      const score = { correct: result.correct, total: result.total, percentage: result.percentage };
      const best = { ...progress[key]?.best };
      if (!retry && (!best[scope] || best[scope].percentage < score.percentage)) best[scope] = score;
      // Keep session progress even if it cannot be saved across reloads.
      progress[key] = { best, latest: { ...score, scope, retry } };
      try {
        if (!storage) return false;
        storage.setItem(storageKey, JSON.stringify(progress));
        return true;
      } catch {
        return false;
      }
    }

    return { getModuleProgress, saveResult };
  }

  const quizStorage = { createProgressStore };
  if (root) root.QuizStorage = quizStorage;
  if (typeof module !== 'undefined' && module.exports) module.exports = quizStorage;
})(typeof window !== 'undefined' ? window : null);
