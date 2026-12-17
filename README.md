# Daily AI Engineering

A hands-on learning project: a course catalog with interactive quizzes for Python, FastAPI, and AI engineering. No build step, no account, and no server are required to try it.

## Live site

Course catalog and quizzes: <https://mahsakeshtkarsohi.github.io/daily-ai-engineering/>

The site is published with GitHub Pages from the `web/` directory by `.github/workflows/deploy-pages.yml`. Every push to `master` that touches `web/` deploys a new version.

## What you get

- A catalog of courses and modules, starting with FastAPI & Modern APIs.
- Section quizzes and a full-module quiz, graded in the browser.
- Short explanations and source links after each answer.
- Quiz progress stays in your browser and is separated by local username. Existing progress moves to Guest. Sharing a score publicly is optional and requires a separate button click after grading.

Local profiles are not password-protected accounts. Anyone with access to the same browser profile can switch usernames and view their local progress. Use a separate browser or OS profile if you share a device and need privacy from other people using it.

## Project layout

The `web/` directory follows CUPID ideas: small, purposeful parts with clear names and one reason to change.

```
web/
  index.html            Page shell: loads styles, data, engine, and UI
  .nojekyll             Tells GitHub Pages to serve files as-is
  catalog/
    catalog.js          Course and module catalog
    fastapi-module-1.js Module 1 content: sections, questions, answers
  quiz/
    engine.js           Pure logic: validate, grade, summarize
    storage.js          Local profiles and quiz progress in localStorage
    python-runner.js    Browser Python runner for coding questions
    leaderboard.js      Supabase PostgREST client
    leaderboard-config.js  Public Supabase URL and anon key (blank by default)
  ui/
    app.js              Rendering and event wiring
  styles/
    main.css            All styling for the site
supabase/
  leaderboard.sql       Leaderboard schema, access policies, and best-scores view
```

How to read it:

- Composable: each file has a small job, and `ui/app.js` combines them at the page level.
- Unix philosophy: `quiz/engine.js` is plain functions with no DOM access, so you can test it with Node.
- Predictable: data flows one way, from `catalog/` into `ui/` through `quiz/`. `index.html` sets the load order.
- Idiomatic: browser scripts use the IIFE pattern, attach one global, and share names such as `COURSE_CATALOG` and `QuizEngine`.
- Domain-based: folders match the problem, not the file type. Catalog data, quiz logic, UI code, and styles live apart.

## Preview locally

No install is needed. Either open the page directly:

```
open web/index.html
```

Or serve it over HTTP, which matches the deployed site more closely:

```
python3 -m http.server 8000 --directory web
```

Then visit <http://localhost:8000/> in your browser.

## Add or edit a course

1. Add questions in a new file under `web/catalog/`, modeled on `fastapi-module-1.js`.
2. Register the module in `web/catalog/catalog.js`.
3. Add any new `<script>` tags to `web/index.html` in load order.
4. Reload the page and check that the catalog validates and the quiz grades.

Module question IDs must stay stable, because saved progress refers to them.

## Shared Leaderboard Setup (Supabase)

1. Create a Supabase project and run `supabase/leaderboard.sql` in its SQL Editor.
2. In `web/quiz/leaderboard-config.js`, paste the HTTPS Project URL and public `anon` key from your project's Settings → API. Never use the `service_role` key or any secret key in the site.
3. Preview or redeploy `web/`. Submit a quiz, then click **Post to Leaderboard** if you want to publish your username and score. Use **Leaderboard** to view public scores.

Without Supabase configuration, local progress works as usual. Only full-module and section scores can be posted; retry scores and answer details stay local. Posted scores are public, and clearing local progress does not remove a post. The leaderboard is informal: usernames are not verified, and scores come from the browser.

## Notes

- The site is static and has no build tool. Supabase is optional and used only for the shared leaderboard.
- `api/python_types_practice.py` is local practice code. It is not part of the published site.
- Licensed under the terms in `LICENSE`.
