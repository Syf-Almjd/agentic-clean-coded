---
description: Reviewer, evaluator and spec-auditor gate before a PR
---
Launch in parallel: **reviewer** (code vs hard rules and lessons), **evaluator** (run the stack, run its acceptance tests and the full e2e suite), **spec-auditor** (shipped behaviour vs spec).
- All pass → `/ship`.
- Any fail → send each finding to the subagent that owns the lane, then re-run only the failed checks.
- Round 3 still failing → stop. Write the state in the handoff and ask a human.
- Any finding that reflects a repeatable mistake → `/lesson`.
