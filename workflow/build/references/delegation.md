# Worktrees and fresh contexts

Long sessions lose track of details. Give each task a clean start and keep state in files.

## Isolate

1. Check whether you are already in a linked worktree: `git rev-parse --git-dir` and `git rev-parse --git-common-dir` differ. If so, stay there.
2. Prefer the host's own worktree tool. Otherwise ask, then run `git worktree add ../<project>-<task> -b <branch>`. Confirm it starts from the commit you expect and that local-only work you need is present.
3. Set up dependencies and run the relevant tests before changing anything, so old failures are known.
4. With guardrails installed, claim the paths first: `node .agentic/guardrails/claim.mjs claim <task> <path...>`. Release them when done.
5. Remove a worktree only after its work is merged or the user agrees. Never discard uncommitted work.

## Delegate

Use subagents where the host supports them and the user or project allows it. Otherwise do the tasks yourself in order, rereading the task file between them.

- The coordinator plans, hands out tasks and reads reports. It does not edit source.
- One fresh builder per task. Give it the task, acceptance check, the files and decisions to read, paths it may change, the project's test command and what to report. Do not paste the conversation.
- A different agent verifies each task against its acceptance check by reading the diff and running the checks. A builder's report is a claim, not evidence.
- Send findings back to the builder. After three failed rounds, stop and ask the user.
- Tasks that touch the same files run one after another.

Record finished tasks, decisions and the next step in `tasks.md` or the handoff file after each task. A new session should be able to continue from those files alone.
