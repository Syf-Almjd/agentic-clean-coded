---
name: review
description: Review a change for regressions, project standards, missing requirements and unneeded code. Optional focus - product, design, architecture, test or security.
---

Read [Matt Pocock's code review skill](references/code-review.md) and apply its standards and spec reviews separately. Use these project defaults in place of its tracker setup and interactive prompts.

- Use the supplied base or the merge base with the local default branch. For local edits only, use HEAD. Include staged, unstaged and relevant untracked files. State the actual scope. Ask if the baseline is ambiguous.
- Skip `/setup-matt-pocock-skills`. Use the supplied request, active `spec.md`, current brief, local task or linked issue as the spec. Without one, mark that review unavailable.
- Use independent reviewers in parallel where supported, otherwise run separate passes yourself. Check correctness, edge cases and test coverage even without a spec. Treat heuristics as suggestions.

## Less code

Run one pass with the "Lean" list in [Ponytail's review](references/ponytail/ponytail-review.md): code to delete, reuse, replace with the platform or merge. Report what can go and how many lines. Skip code that validation, security, accessibility or the spec requires.

## Spec mode

With an active `spec.md` and `tasks.md`, also check convergence. Use steps 1 to 6 of the installed `speckit-converge` skill: compare current code with every requirement, plan decision and task, including checked ones, and list what is missing, partial, contradicting or unrequested. Stop before it writes. Offer to run `speckit-converge` to append the remaining work to `tasks.md`.

## Focus

Run every review above by default. When the user names a focus, or the diff clearly needs one, add the matching pass from [lenses](references/lenses.md): product, design, architecture, test or security.

Stay read-only. Report findings with location, impact, supporting evidence and a way to reproduce the issue. Rank them P0 (do not release), P1 (fix before release), P2 and P3. Separate confirmed defects from open questions and note checks you could not run.
