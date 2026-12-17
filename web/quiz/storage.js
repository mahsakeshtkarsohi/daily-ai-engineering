(function (root) {
  'use strict';

  const legacyKey = 'daily-ai-engineering.progress.v1';
  const progressKey = 'daily-ai-engineering.progress.v2';
  const profileKey = 'daily-ai-engineering.profile.v1';
  const guestKey = '__guest__';
  const reserved = key => key === guestKey;
  const own = (object, key) => Object.hasOwn(object, key) ? object[key] : undefined;
  const moduleKey = (courseId, moduleId) => `${courseId}/${moduleId}`;

  function normalizeUsername(raw) {
    return typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
  }

  function validateUsername(raw) {
    const username = normalizeUsername(raw);
    const ok = raw == null || (typeof raw === 'string' &&
      (!username || /^[A-Za-z0-9][A-Za-z0-9 _.-]{1,23}$/.test(username)));
    return { ok, username, error: ok ? '' : 'Use 2–24 characters: letters, numbers, spaces, underscores, dots or hyphens. Start with a letter or number.' };
  }

  function readObject(storage, key) {
    try {
      const stored = JSON.parse(storage?.getItem(key));
      return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : null;
    } catch {
      return null;
    }
  }

  function writeObject(storage, key, value) {
    try {
      if (!storage) return false;
      storage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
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

    // Retain changes for this session if storage is blocked or full. Read the
    // persisted map again before writing so other tabs' profiles are preserved.
    const unsaved = new Map();
    function loadProfiles() {
      return { ...readObject(storage, progressKey), ...Object.fromEntries(unsaved) };
    }

    function writeProfile(key, profile) {
      const profiles = { ...loadProfiles(), [key]: profile };
      if (!writeObject(storage, progressKey, profiles)) {
        unsaved.set(key, profile);
        return false;
      }
      unsaved.clear();
      return true;
    }

    const legacy = readObject(storage, legacyKey);
    if (legacy && !Object.hasOwn(loadProfiles(), guestKey)) {
      writeProfile(guestKey, { displayName: 'Guest', modules: legacy });
    }

    const remembered = readObject(storage, profileKey);
    const rememberedName = validateUsername(remembered?.activeName);
    let activeKey = rememberedName.ok && rememberedName.username &&
      rememberedName.username.toLowerCase() === remembered?.activeKey &&
      own(loadProfiles(), remembered.activeKey) ? remembered.activeKey : guestKey;
    let activeName = reserved(activeKey) ? 'Guest' : rememberedName.username;

    function getActiveUser() {
      return { key: activeKey, name: activeName, isGuest: reserved(activeKey) };
    }

    function setActiveUser(rawName) {
      const { ok, username, error } = validateUsername(rawName);
      if (!ok) return { ok, user: getActiveUser(), error };
      activeKey = username ? username.toLowerCase() : guestKey;
      const current = own(loadProfiles(), activeKey);
      activeName = current?.displayName || username || 'Guest';
      if (!reserved(activeKey) && !current) writeProfile(activeKey, { displayName: activeName, modules: {} });
      writeObject(storage, profileKey, { activeKey, activeName });
      return { ok, user: getActiveUser() };
    }

    function listUsers() {
      return Object.entries(loadProfiles()).filter(([key]) => !reserved(key)).map(([key, profile]) => ({
        key, name: profile.displayName, modulesPracticed: Object.keys(profile.modules ?? {}).length,
      }));
    }

    function getModuleProgress(courseId, moduleId) {
      return own(loadProfiles(), activeKey)?.modules?.[moduleKey(courseId, moduleId)];
    }

    function saveResult(courseId, moduleId, { sectionId, retry = false }, result) {
      const key = moduleKey(courseId, moduleId);
      const scope = sectionId == null ? 'full' : `section:${sectionId}`;
      const score = { correct: result.correct, total: result.total, percentage: result.percentage };
      const modules = own(loadProfiles(), activeKey)?.modules;
      const best = { ...modules?.[key]?.best };
      if (!retry && (!best[scope] || best[scope].percentage < score.percentage)) best[scope] = score;
      const latest = { ...score, scope, retry };
      return writeProfile(activeKey, { displayName: activeName, modules: { ...modules, [key]: { best, latest } } });
    }

    function clearActiveUserProgress() {
      return writeProfile(activeKey, { displayName: activeName, modules: {} });
    }

    return { getModuleProgress, saveResult, getActiveUser, setActiveUser, listUsers, clearActiveUserProgress };
  }

  const quizStorage = { createProgressStore, normalizeUsername, validateUsername };
  if (root) root.QuizStorage = quizStorage;
  if (typeof module !== 'undefined' && module.exports) module.exports = quizStorage;
})(typeof window !== 'undefined' ? window : null);
