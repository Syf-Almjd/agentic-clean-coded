---
name: build
description: Implement a requested change in small steps with test-driven development and the least new code.
---

Read the active task, applicable project instructions, .agentic/context.md, relevant lines of .agentic/lessons.md and nearby tests. Verify commands against the project's CI.

## Pick the work

- With an active `tasks.md`, take the next unchecked task whose dependencies are done. Read only the parts of `spec.md` and `plan.md` it refers to. Mark it `[X]` only after its check passes. Stop and ask if a checklist for the feature is unfinished.
- Otherwise use the brief, plan or request in the conversation.

For more than two independent tasks, or work that should not disturb the current checkout, read [delegation](references/delegation.md). If `.agentic/team.json` names workers, follow the team skill's lead loop instead.

## Write less

Before writing, apply [Ponytail](references/ponytail/ponytail.md) to this task only, not the whole session. Use **full** by default. Use **lite** when a spec or the user already decided the approach: build it as agreed and name the smaller option in one line. Never use ultra unless the user asks. Its limits hold: no cuts to validation, data safety, security, accessibility or anything the user asked for. Mark a deliberate shortcut with `shortcut: <limit>, <when to upgrade>` so sleep-eval can list it.

## Write it with tests

Read and follow [Matt Pocock's TDD skill](references/tdd.md), including its [test examples](references/tests.md) and [mocking guide](references/mocking.md). Where it calls for `codebase-design`, use the architecture skill's reference. Reuse agreed test boundaries. For each behavior, write one failing test through a public interface and make the smallest change that passes. Repeat for the next acceptance check. Leave refactoring decisions for review. If no executable test applies, explain how you verified the result.

If a test fails for a reason you cannot explain, switch to debug instead of guessing. For visible changes, read the design-rules skill and look at real screenshots at the project's breakpoints while you work.

## Finish

Say a thing works only after running the command that proves it, on the final code, and reading its result. Use check when unit tests cannot show the behavior. Preserve unrelated edits, review the final diff and report what changed, test results and remaining risks.
