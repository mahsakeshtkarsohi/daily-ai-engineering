---
name: check-my-answer
description: "Check my answers in every module: run its tests, grade each question against the linked docs page, give hints instead of solutions, and suggest what to review."
---

# check my answer

When I ask you to check a learning module:

Read the module and the docs page linked at its top.
Run pytest for that module and report what passes and fails.
For each question, mark it ✅ correct, 🟡 partly correct, or ❌ wrong.
For anything not fully correct, give a hint first, not the full answer. Show the solution only if I ask.
Point out any Python style issues, such as missing type hints or naming.
End with a score, the concepts I should review (with links to the doc sections), and one extra exercise on my weakest point.
Never edit my answers. Write feedback to learning/feedback/<nn>.md.