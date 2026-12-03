---
description: Orchestrate subagents to build an approved spec
---
You are the orchestrator. You do not write feature code.
1. Read the approved spec ($ARGUMENTS) and work/claims/. Skip tasks someone else holds.
2. For each ready task: `make claim task=<id> lane=<lane>`, create a worktree, then launch an **implementer** subagent and a **test-writer** subagent for that lane. Run independent lanes in parallel.
3. Launch the **evaluator** now, in parallel. It writes Playwright acceptance tests from the spec only, before seeing code.
4. Each subagent reports back: files changed, tests added, test results, open questions. Track progress in work/handoffs/<branch>.md.
5. If a subagent passes its budget, stop it, record why, and ask the user.
6. When every task reports done, run `/review`.
