# Daily AI Engineering

A hands-on learning project: a course catalog with interactive quizzes for Python, FastAPI, and AI engineering. No build step, no account, and no server are required to try it.

## Live site

Course catalog and quizzes: <https://mahsakeshtkarsohi.github.io/daily-ai-engineering/>

The site is published with GitHub Pages from the `web/` directory by `.github/workflows/deploy-pages.yml`. Every push to `master` that touches `web/` deploys a new version.

## What you get

- A catalog of courses and modules, starting with FastAPI & Modern APIs.
- Section quizzes and a full-module quiz, graded in the browser.
- Short explanations and source links after each answer.
- Progress saved in your browser with `localStorage`. Nothing is uploaded.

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
    storage.js          Progress persistence in localStorage
  ui/
    app.js              Rendering and event wiring
  styles/
    main.css            All styling for the site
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

## Notes

- The site is static. There is no backend and no build tool.
- `api/python_types_practice.py` is local practice code. It is not part of the published site.
- Licensed under the terms in `LICENSE`.
