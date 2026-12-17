---
name: build
description: Implement a requested change in small steps using Matt Pocock's test-driven development workflow.
---

Read the active task, applicable project instructions, .agentic/context.md and nearby tests. Verify commands against the project's CI.

If the TDD reference calls for an unavailable `codebase-design` skill, follow the repository's existing public interfaces and test boundaries. No extra skill installation is required.

Read and follow [Matt Pocock's TDD skill](references/tdd.md), including its [test examples](references/tests.md) and [mocking guide](references/mocking.md). Reuse agreed test boundaries. For each behavior, write one failing test through a public interface and make the smallest change that passes. Repeat for the next acceptance check. Leave refactoring decisions for review. If no executable test applies, explain how you verified the result.

Preserve unrelated edits. Run relevant project checks, review the final diff and report what changed, test results and remaining risks.
