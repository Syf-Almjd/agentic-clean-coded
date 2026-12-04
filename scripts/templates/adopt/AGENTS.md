# AGENTS.md — start here

Every agent (Claude, Codex, Cursor, any model) reads this first. Keep it under 150 lines.

## 1. Before anything
1. Read `docs/hard-rules.md` and `docs/architecture.md` (layers and **keep it simple**).
2. Read `docs/lessons.md` — mistakes already made here. Don't repeat them.
3. Check `work/claims/` so you don't take work someone else holds.
4. If `work/handoffs/<your-branch>.md` exists, resume from it.

## 2. Mode: moving forward in an existing codebase
This repository adopted the agentic harness **in place** (`docs/adopting-existing-code.md`).
- **Existing code is grandfathered** in `.arch-baseline.json`. Do **not** rewrite or refactor existing code unless a spec asks for it.
- **New code** goes through `/start` → `/plan` → `/build` → `/review` → `/ship` → `/pr-check` and follows clean architecture + ≤ 300 lines per file + tests.
- **Touched grandfathered files** follow the ratchet: never grow them past their `.arch-baseline.json` line count or add new violations. When you shrink one below 300 lines, run `node scripts/arch-check.mjs --write-baseline` to lock in the win.

## 3. The flow
| Step | Command | Output |
|---|---|---|
| Onboard | `/adopt` | Maps existing folders into `AGENTS.md`, `ownership.yml`, `.agentic.json`, `.arch-baseline.json` |
| Interview | `/start` | `docs/specs/NNN-*.md` |
| Research | `/research` | `research/NNN-*/findings.md`, user decision in `docs/decisions/` |
| Plan | `/plan` | Task list in the spec, user confirms |
| Claim | `/claim` | `work/claims/<task>.md` per task |
| Build | `/build` | Code + tests in claimed lanes |
| Review | `/review` | Reviewer, evaluator, spec-auditor verdicts (max 3 rounds) |
| Ship | `/ship` | PR with a risk label from `docs/pr-types.md` |
| See it through | `/pr-check` | PR reviewed, every CI check green |

## 4. Map
<!-- Filled by /adopt: list real folders, where new features live, and which folders are grandfathered. -->
| Path | What | Status |
|---|---|---|
| `docs/` | rules, lessons, specs, decisions | harness |
| `work/` | live claims and handoffs | harness |
| `ownership.yml` | which paths each lane may edit | harness |

## 5. Commands
```
# Harness checks
scripts/docs-check.sh                      # doc line budgets, broken links, stale handoffs
node scripts/arch-check.mjs                # architecture and ratchet baseline checks
node scripts/arch-check.mjs --write-baseline
node --test .claude/hooks/hooks.test.mjs   # agent safety hook tests
scripts/pr-type-detect.sh origin/main      # minimum PR risk label
scripts/pr-watch.sh                        # wait for PR checks, print failing logs

# Project commands (filled by /adopt)
# build / test / dev / lint
```

Commands and docs in the harness say `make …`. There may be no Makefile here, so use:
| They say | Run |
|---|---|
| `make test` · `make e2e` · `make contract` · `make dev` | the project commands above (skip what doesn't exist, and say so) |
| `make arch-check` · `make docs-check` | `node scripts/arch-check.mjs` · `scripts/docs-check.sh` |
| `make freshness` | `node scripts/freshness.mjs` |
| `make claim task=T lane=L` | `scripts/claim.sh T L` |

## 6. Keep the docs alive
Update in the **same PR** as the code:
- Reviewer caught a repeatable mistake → add one line to `docs/lessons.md` (`/lesson`)
- Same lesson 3 times → turn it into a lint rule or hard rule, then delete the lesson
- End of every session → update `work/handoffs/<branch>.md` (`/handoff`)
