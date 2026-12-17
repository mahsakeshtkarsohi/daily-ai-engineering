(function (root) {
  'use strict';

  // From your Supabase project's Settings → API: use the HTTPS Project URL
  // and the public anon key (never paste a service_role key or other secret).
  const config = {
    supabaseUrl: '', // e.g. https://your-project-ref.supabase.co
    supabaseAnonKey: '',
    table: 'leaderboard_entries',
    view: 'leaderboard_best',
  };

  if (root) root.LEADERBOARD_CONFIG = config;
  if (typeof module !== 'undefined' && module.exports) module.exports = config;
})(typeof window !== 'undefined' ? window : null);
