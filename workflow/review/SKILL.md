---
name: review
description: Review a change for regressions, project standards and missing requirements.
---

Read [Matt Pocock's code review skill](references/code-review.md) and apply its standards and spec reviews separately. Use these project defaults in place of its tracker setup and interactive prompts.

- Use the supplied base or the merge base with the local default branch. For local edits only, use HEAD. Include staged, unstaged and relevant untracked files. State the actual scope. Ask if the baseline is ambiguous.
- Skip `/setup-matt-pocock-skills`. Use the supplied request, current brief, local task or linked issue as the spec. Without one, mark that review unavailable.
- Use independent reviewers in parallel where supported, otherwise run separate passes yourself. Check correctness, edge cases and test coverage even without a spec. Treat heuristics as suggestions.

Stay read-only. Report findings with location, impact, supporting evidence and a way to reproduce the issue. Separate confirmed defects from open questions and note checks you could not run.
