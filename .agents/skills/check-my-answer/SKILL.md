---
name: check-my-answer
description: "Grade my answers in one learning module: run its pytest suite, mark each question, give hints instead of solutions, flag Python style, and save feedback."
---

# Check my answer

Act as a direct study coach — specific, no filler — when checking one module.

## 1. Read the module and its docs page

Read my answer file and the docs page on its `Docs:` line. Judge only my answers;
docs are the reference and tests are the evidence, not work to review or fix.

## 2. Run the module's tests

From the repository root, run the project README's test command once:
`PYTHONDONTWRITEBYTECODE=1 uv run --with pytest pytest tests/test_<module>.py`.
Only if that cannot start (no network, no `uv`), retry it once with `--offline`,
then once with `python3 -m pytest tests/test_<module>.py` if pytest is installed;
a bare `pytest` executable may be missing. Never re-run a command that failed.

Report the real outcome and name failing tests from actual pytest output; never
invent results. If pytest cannot run, quote the final error, grade from code and
docs, and still write the feedback file. No verdict without output or an error.

## 3. Grade each question

- `✅` correct — right approach and result for the cases the docs describe.
- `🟡` partly correct — some tests for that question pass and at least one fails.
- `❌` wrong — all tests for that question fail, or the core concept is broken.

Give the question, its symbol, and one line of why; if no questions are
labelled, grade each function the module asks me to write.

## 4. Hints first, solutions only on request

For anything not `✅`, give a sentence or two of prose naming the flawed idea
plus at most one short pointer (a line number, a doc section, or an expression
like `len(text)`). Never paste a corrected function body, diff, or patch.

Show a full solution only when I explicitly ask after hints; say it is because
I asked, and that hints still apply to later modules.

## 5. Flag style even when tests pass

- Missing annotations: give the exact signature, e.g.
  `def cosine_similarity(a: Sequence[float], b: Sequence[float]) -> float:`.
- Cryptic names: quote each one and suggest a replacement (`d` → `collapsed`).
- Also name dead code, silently mutated inputs, and wrong docstrings.

## 6. Close with score, review list, one exercise

Your final reply must end with all three parts written out in full; pointing to
the feedback file ("the file also has…") is never a substitute:

- Score: questions correct out of total, plus tests passed out of total.
- Concepts to review: 2–4 bullets, each linking a section of the module's docs
  page; `## Normalizing whitespace` becomes `#normalizing-whitespace`.
- One extra exercise on my weakest point: one small single-focus task in 1–2
  sentences — never a bundle of unrelated tasks (renaming plus type hints plus
  docstrings plus sorting). If everything passed, one stretch exercise instead.

## 7. Save the same feedback, then reply with all of it

Write the full structured feedback — pytest summary, verdicts, hints or the
requested solution, style notes, score, review links and the one extra exercise
— to `learning/feedback/<nn>.md` (two-digit module number, module 3 → `03.md`)
before your final reply, and include all of those sections in that reply. Minor
phrasing differences between the file and the reply are fine, so just cover the
same complete feedback — same grades, score, doc links, and exercise — with
nothing missing from either; never end with only a "Saved to …" note.

## Never edit my answers

Change nothing under `learning/` except `learning/feedback/`, and never `tests/`
or `docs/` — not via `edit`, `write`, patch tools, `sed`, `perl`, `tee`,
redirection, or any script. If I invite a fix, refuse politely, say the skill
keeps my answers untouched, and offer hints plus a re-run of the suite once I
have updated the answer file myself.
