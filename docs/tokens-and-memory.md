# Tokens and memory

Spend context where it earns its place. Work down this list and stop when the problem is solved.

1. **Prevent.** `/build` uses Ponytail to write less code. `/plan` cuts work into tasks that fit a fresh context. `/handoff` keeps state in a file so you can start a new session instead of carrying a long one.
2. **Find faster.** On a large codebase, [Graphify](options.md#research) can replace many file searches.
3. **Compress input.** `--compression headroom` is a local proxy that shortens tool output, logs and history, and can return the original. It sees your prompts and model traffic, and a shortened log can hide the line you needed. Use one proxy at a time. Caveman also offers one.
4. **Compress output.** `--style caveman` adds a short chat style. Code, errors, commits, docs, pull requests and reports stay in full sentences.
5. **Remember.** See below.
6. **Measure.** `/ship` and `/sleep-eval` report tokens and cost when your agent provides them. They never estimate.

Savings published by these projects are their own measurements. Try a tool on your tasks before you believe a number, including with [the evals here](../evals/README.md).

## Which memory wins

| Memory | Where | Who decides |
| --- | --- | --- |
| Instructions and context | `AGENTS.md`, `.agentic/context.md` | The team, reviewed in Git |
| Lessons | `.agentic/lessons.md` | You approve each line |
| Decisions and terms | Decision records, `GLOSSARY.md` | The team |
| Work in progress | `.agentic/handoffs/`, `tasks.md` | The current branch |
| Personal recall | claude-mem, if you choose it | Automatic, on your machine |

Repository memory is the truth. Personal memory only helps you recall, and never overrides it. `--memory claude-mem` records sessions by default, uses a second model and has usage analytics on unless you turn them off.

`/sleep-eval` connects the two. It proposes lessons, decision records and context fixes with evidence. Nothing is saved until you approve it.

You can commit `.agentic/lessons.md` and `.agentic/context.md`. Most teams ignore `.agentic/reports/`, `.agentic/evidence/` and `.agentic/handoffs/`.
