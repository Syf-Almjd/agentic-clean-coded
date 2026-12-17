---
name: handoff
description: Save the state of the current work so a fresh session or another person can continue it.
---

Use the content rules in [Matt Pocock's handoff skill](references/handoff.md). Save to `.agentic/handoffs/<branch>.md` in the project instead of the temporary folder, replacing slashes in the branch name with dashes. Update the existing file for this branch instead of adding another. Refuse symlink destinations.

Keep it under 40 lines:

- Goal and link to the spec, plan, issue or pull request. Link rather than repeat them.
- Done, with the commit or file and the check that proved it.
- In progress, including uncommitted files.
- Decisions made and why. Dead ends worth avoiding.
- Next step as one action, and the command that shows whether it worked.
- Time written, branch and HEAD.

To resume, read the file, then verify its claims against the branch, working tree and tests before acting. Say what no longer holds. Delete the file once the work is merged and the user agrees.
