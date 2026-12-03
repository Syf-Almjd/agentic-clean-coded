# Working together: many people, many agents

## Identity
Each person works on their own branch: `<person>/<spec>-<slug>`. Each agent works in its own git worktree, so two agents never share a working folder.
```
git worktree add ../wt-012-identity -b sam/012-identity
```

## Claims (who is doing what)
One file per task in `work/claims/<task-id>.md`. One file each means no merge conflicts.
- `make claim task=012-login lane=identity` creates it. Commit and push it right away so others see it.
- A lane is a key in `ownership.yml`. One active claim per lane. A hook blocks edits outside your lane.
- Claim older than 48h with no commits → anyone may take it. Note that in the file.
- Delete the claim in the PR that finishes the task.

## Handoffs (resume anywhere)
`work/handoffs/<branch>.md` (slashes become dashes: `sam/012-login` → `sam-012-login.md`) holds: done, in progress, blocked, next step, budget used. Update it at the end of every session (`/handoff`). A new person or agent starts by reading it.

## Shared files
| File | Conflict strategy |
|---|---|
| `docs/lessons.md` | `merge=union`, append only |
| `packages/contracts` | one lane, `contracts`. Changes land first in their own small PR |
| `ownership.yml`, `docs/hard-rules.md` | humans only, via CODEOWNERS |

## Budgets
Every claim has a budget (time and tokens). The orchestrator stops a subagent that goes past it and writes why in the handoff.
