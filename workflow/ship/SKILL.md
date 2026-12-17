---
name: ship
description: Check release readiness and prepare the requested commit or pull request.
---

Read the repository's contribution and release instructions. Check branch, base, staged changes and working tree. Match the diff to the agreed scope and exclude unrelated work.

## Gate

Do not call the change ready until each item is true or the user accepts the exception by name:

- Every acceptance check has fresh evidence from the code being shipped. Run the required checks now and read the results.
- No open P0 or P1 review finding, including design findings for changed screens.
- In Spec mode, every task in `tasks.md` is done and review found nothing missing from the spec.
- Changed screens have current screenshots at the project's breakpoints, covering the states that changed.
- No secrets, debug output or leftover prototype code in the diff.

## Prepare

Write a summary covering user-visible behavior, evidence, remaining risks and rollback. Attach or link the screenshots. List new `shortcut:` comments. Include tokens, cost and time for the task only if the host reports them. Write "not reported" otherwise and never estimate.

Write commits and pull requests in plain, full sentences even when a terse chat style is active. Follow project rules for labels, review and CI. Only commit, push, publish, merge or deploy when that action is authorized. Verify remote checks against the exact pushed commit. Report what shipped, what is ready and what remains blocked.
