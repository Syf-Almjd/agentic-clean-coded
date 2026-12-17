# Guardrails

Optional hooks installed into `.agentic/guardrails/` with `--guardrails`. They catch common accidents. They are a safety net, not a sandbox: an agent that tries to get around them can. Keep using your agent's permissions, a sandbox, branch protection, least-privilege credentials and backups.

| File | Runs | Does |
| --- | --- | --- |
| guard.mjs | before shell commands and edits | blocks destructive commands, new credentials and paths claimed by another branch |
| stop.mjs | when the agent finishes | runs your test command if code changed since the last green run |
| claim.mjs | by hand or by an agent | `claim <task> <path...>`, `list`, `release <task>` |

The other `.mjs` files are their parts. `hooks.<agent>.json` is the hook configuration for each agent. This README is not installed.

## Settings

`config.json` belongs to the project and is never overwritten.

- `test`: shell command for the stop hook, such as `"npm test"`. `null` turns it off.
- `testTimeoutSeconds`: default 300. The hook itself ends after 900 seconds, so raise its timeout in the hook file too if you need longer.
- `allow`: exact command lines a person accepts. Each must match the whole command. Credentials are still checked.

Codex runs project hooks only after you trust them once with `/hooks`. The scripts need Node.js on the PATH (tested on Node 26) and a POSIX shell.

## What is blocked

- Git: force pushes, `reset --hard`, `clean -f`, `branch -D`, `checkout` or `restore` of the whole tree, `checkout -f`, `switch --discard-changes`
- Recursive `rm` of `/`, a system folder, the home folder, the working folder, anything above it, or `*`
- `terraform destroy`, `kubectl delete`, `helm uninstall`, deleting Docker volumes, `docker system prune`, `docker compose down -v`
- `DROP`, `TRUNCATE` and `DELETE` without `WHERE` sent to a database client
- Private keys and AWS, GitHub, Slack, Stripe live, Google, Anthropic and OpenAI keys in edits and commits. The message names the place and kind, never the value.

Chained commands, substitutions, `bash -c`, `sudo`, `ssh`, `xargs`, `docker exec` and text piped into a shell are followed. Quoted text, commit messages and files written with a heredoc are not treated as commands.

## What gets past it

- Scripts, Makefiles, package scripts, aliases, Git aliases and other languages, such as `node -e` or `python -c`
- Commands built from variables or encoded text, and SQL or shell read from a file
- Other destructive commands, such as `find -delete`, `dd`, `git stash clear` or a cloud CLI
- Files written by shell commands are not checked against claims. Their credentials are found only at commit, and not when one command line creates, stages and commits the file.
- Credentials in other formats, split over several strings, in binary files or in files over 1 MiB
- Commits made by scripts, merges, cherry-picks or Git clients
- An agent can edit these files, `allow` or a claim. Review changes to `.agentic/guardrails/`.
- The first stop without changed code records a starting point. Commits made before that are not tested. After three failed runs in a row the agent may stop. Some agents report an active stop hook, and then the second stop already passes.
- If Node or these files are missing, nothing is checked. Unreadable hook input and internal errors let the call through with a warning.

## Claims

Claims are stored in the shared Git folder, so all worktrees of one clone see them. Other clones do not. A claim belongs to a branch, or to the worktree when HEAD is detached. `release` works from any branch, so old claims can be removed. Ask before releasing someone else's.
