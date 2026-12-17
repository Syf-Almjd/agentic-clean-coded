# The lead's loop

Workers can be wrong and still sound sure. Treat every report as a claim and check it yourself.

## 1. Decide what done means

Use start and plan as usual. Write the acceptance tests yourself, or check the ones the plan names, and commit them before handing out work. Workers never write or change the tests that judge them.

## 2. Choose who does each task

Do it yourself when the task is small, unclear, touches security, data or public interfaces, or needs a decision. Hand it out when it has clear tests, a few known files and no open decisions. Tasks that touch the same files go to one worker or run one after another.

## 3. Write the brief

Keep each brief short. A worker sees only the brief and the files.

```markdown
# Task: <short id>
Goal: <one observable behavior>
Read first: <the few files and decisions it needs>
Change only: <paths it may edit>
Done when: <the exact test command> passes, and <behavior that must stay the same> is unchanged
Do not: change tests, specs, instructions, dependencies or CI. Do not push, merge or install anything.
Report: files changed, what you ran, anything you were unsure about
```

## 4. Run the worker

- **Host workers** (`"workers": "host"`): start one subagent per task with the host's subagent tool, the model from `team.json` and its own worktree. In Claude Code, that is the Agent tool with `model` and `isolation: "worktree"`. If the host has no subagent tool, do the task yourself.
- **External workers** (`"workers": "external"`): save the brief to a file outside the project or in `.agentic/handoffs/`, commit the tests, then run `node <team skill folder>/scripts/worker.mjs <brief.md>`. It makes a worktree and a `team/<task>` branch next to the project, runs the worker there and commits its work on that branch. It prints a JSON report: `status`, `changed`, `protected`, `seconds`, `tokens` and the `review` command. `protected` lists files the worker must not change: reject those. Run independent briefs at the same time in separate commands.
- Stop a worker that passes `timeoutMinutes`. The script does this for external workers.

## 5. Check

1. Read the whole diff against the brief. Reject changes outside "Change only", edits to tests, specs, instructions, dependencies or CI, and anything nobody asked for.
2. Run the tests yourself, on the worker's final code. Never trust its report that they pass.
3. Use the review skill on the diff. Fix small issues yourself.

## 6. Send back or take over

Send specific findings back to the same worker: the failing test, the line, what is expected. After `maxRounds` failed rounds, or if the worker hit a rate limit, do the task yourself and tell the user in one line.

## 7. Finish

Merge accepted work into the feature branch, for example `git merge --squash team/<task>`, run every check again and continue with review and ship. Remove worktrees after their work is merged: `git worktree remove <path>` and `git branch -D team/<task>`. Before a push, merge or deploy, give the user a plain summary and ask one yes-or-no question.

Tell the user in plain words what the team did: tasks done by workers, tasks you took over and why.
