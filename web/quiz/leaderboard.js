(function (root) {
  'use strict';

  const defaults = typeof module !== 'undefined' && module.exports ? require('./leaderboard-config.js') : root.LEADERBOARD_CONFIG;
  const fields = 'username,course_id,module_id,scope,correct,total,percentage,created_at';
  const rankOrder = 'percentage.desc,correct.desc,created_at.asc';
  const isUsername = name => typeof name === 'string' && /^[A-Za-z0-9][A-Za-z0-9 _.-]{1,23}$/.test(name);
  const isId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id);
  const isScope = scope => scope === 'full' || (typeof scope === 'string' && /^section:[A-Za-z0-9_-]+$/.test(scope));
  const isInteger = number => Number.isInteger(number) && number >= 0 && number <= 2147483647;
  const failure = error => ({ ok: false, error });

  function baseUrl(config) {
    const value = config?.supabaseUrl;
    if (typeof value !== 'string' || !value.trim().startsWith('https://')) return '';
    try {
      const url = new URL(value.trim());
      if (url.username || url.password || url.search || url.hash) return '';
      return url.href.replace(/\/+$/, '');
    } catch {
      return '';
    }
  }

  function isConfigured(config = defaults) {
    return Boolean(baseUrl(config) && typeof config?.supabaseAnonKey === 'string' && config.supabaseAnonKey.trim());
  }

  function validateEntry(entry) {
    const { username, courseId, moduleId, scope, correct, total, percentage } = entry ?? {};
    if (!isUsername(username)) return failure('Enter a valid username (2–24 characters).');
    if (!isId(courseId) || !isId(moduleId)) return failure('Invalid course or module ID.');
    if (!isScope(scope)) return failure('Invalid quiz scope.');
    if (!isInteger(correct) || !isInteger(total) || total === 0 || correct > total ||
        !isInteger(percentage) || percentage !== Math.round((correct * 100) / total)) {
      return failure('Invalid score or percentage.');
    }
    return { ok: true };
  }

  function rank(a, b) {
    const time = Date.parse(a.created_at) - Date.parse(b.created_at);
    const fraction = value => (/(?:\.(\d+))/.exec(value)?.[1] ?? '').padEnd(6, '0');
    return b.percentage - a.percentage || b.correct - a.correct || time ||
      fraction(a.created_at).localeCompare(fraction(b.created_at));
  }

  function dedupeBestEntries(rows) {
    const best = new Map();
    for (const row of rows) {
      const key = row.username.toLowerCase();
      if (!best.has(key) || rank(row, best.get(key)) < 0) best.set(key, row);
    }
    return [...best.values()].sort(rank);
  }

  function endpoint(config, relation) {
    if (typeof relation !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(relation)) {
      throw new Error('Invalid leaderboard table or view name.');
    }
    return `${baseUrl(config)}/rest/v1/${encodeURIComponent(relation)}`;
  }

  function headers(config) {
    const key = config.supabaseAnonKey.trim();
    return { apikey: key, Authorization: `Bearer ${key}` };
  }

  function requestError(response) {
    return typeof response?.status === 'number' ? `Supabase returned HTTP ${response.status}.` : 'Invalid response from Supabase.';
  }

  async function submitScore(entry, options) {
    try {
      const config = options?.config ?? defaults;
      if (!isConfigured(config)) return failure('The shared leaderboard is not configured.');
      const validated = validateEntry(entry);
      if (!validated.ok) return validated;
      const { username, courseId, moduleId, scope, correct, total, percentage } = entry;
      const fetcher = options?.fetch || globalThis.fetch;
      const response = await fetcher(endpoint(config, config.table ?? defaults.table), {
        method: 'POST', headers: { ...headers(config), 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify({ username, course_id: courseId, module_id: moduleId, scope, correct, total, percentage }),
      });
      if (!response.ok) return failure(requestError(response));
      const data = await response.json();
      if (!Array.isArray(data) || data.length !== 1 || !data[0] || typeof data[0] !== 'object') {
        return failure('Supabase did not confirm the posted score.');
      }
      return { ok: true, entry: data[0] };
    } catch {
      return failure('Could not confirm the score was posted. Check the connection and leaderboard before trying again.');
    }
  }

  async function fetchLeaderboard(query, options) {
    const fail = error => ({ ...failure(error), entries: [] });
    try {
      const config = options?.config ?? defaults;
      if (!isConfigured(config)) return fail('The shared leaderboard is not configured.');
      const { courseId, moduleId, scope = 'full', limit = 25 } = query ?? {};
      if (!isId(courseId) || !isId(moduleId) || !isScope(scope) || !isInteger(limit) || limit < 1) {
        return fail('Invalid leaderboard filter or limit.');
      }
      const fetcher = options?.fetch || globalThis.fetch;
      const filters = new URLSearchParams({ select: fields, course_id: `eq.${courseId}`,
        module_id: `eq.${moduleId}`, scope: `eq.${scope}`, order: rankOrder, limit });
      const get = (relation, params = filters) => fetcher(`${endpoint(config, relation)}?${params}`, {
        method: 'GET', headers: headers(config), cache: 'no-store',
      });
      async function readRows(response) {
        const rows = await response.json();
        if (!Array.isArray(rows) || rows.some(row => !row || !Number.isFinite(Date.parse(row.created_at)) ||
            row.course_id !== courseId || row.module_id !== moduleId || row.scope !== scope ||
            !validateEntry({ ...row, courseId, moduleId }).ok)) {
          throw new Error('Invalid leaderboard response.');
        }
        return rows;
      }
      const response = await get(config.view ?? defaults.view);
      if (response.ok) return { ok: true, entries: dedupeBestEntries(await readRows(response)).slice(0, limit) };
      if (response.status !== 404) return fail(requestError(response));

      // Apply the limit to distinct usernames, not rows: one name can occupy
      // several pages of raw entries. The table's identity breaks exact ties.
      const best = new Map();
      const params = new URLSearchParams(filters);
      params.set('order', `${rankOrder},id.asc`);
      params.set('limit', Math.min(limit, 100));
      // A duplicate-heavy endpoint can page forever without ever filling `limit`
      // distinct names, so bound the fallback loop regardless of the reply.
      const maxPages = 20;
      let offset = 0;
      let pages = 0;
      while (best.size < limit && pages < maxPages) {
        pages += 1;
        params.set('offset', offset);
        const page = await get(config.table ?? defaults.table, params);
        if (!page.ok) return fail(requestError(page));
        const rows = await readRows(page);
        if (!rows.length) break;
        for (const row of rows) {
          const key = row.username.toLowerCase();
          if (!best.has(key) || rank(row, best.get(key)) < 0) best.set(key, row);
        }
        offset += rows.length;
      }
      return { ok: true, entries: [...best.values()].sort(rank).slice(0, limit) };
    } catch {
      return fail('Could not load the leaderboard. Check your connection and Supabase setup.');
    }
  }

  const leaderboard = { isConfigured, validateEntry, submitScore, fetchLeaderboard, dedupeBestEntries };
  if (root) root.QuizLeaderboard = leaderboard;
  if (typeof module !== 'undefined' && module.exports) module.exports = leaderboard;
})(typeof window !== 'undefined' ? window : null);
