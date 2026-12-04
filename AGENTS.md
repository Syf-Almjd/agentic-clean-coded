# AGENTS.md — start here

Every agent (Claude, Codex, Cursor, any model) reads this first. Keep it under 150 lines.

## 1. Before anything
1. Read `docs/hard-rules.md`. These are non-negotiable. Then `docs/architecture.md`: the layers, and **keep it simple**.
2. Read `docs/lessons.md`. These are mistakes already made here. Don't repeat them.
3. Check `work/claims/` so you don't take work someone else holds.
4. If `work/handoffs/<your-branch>.md` exists, resume from it.

## 2. The flow
| Step | Command | Who | Output |
|---|---|---|---|
| Interview | `/start` | main agent + user | `docs/specs/NNN-*.md` |
| Research | `/research` | researcher subagents | `research/NNN-*/findings.md`, user's decision in `docs/decisions/` (only for research+build track) |
| Plan | `/plan` | orchestrator | task list in the spec, user confirms |
| Claim | `/claim` | orchestrator | `work/claims/<task>.md` per task |
| Build | `/build` | implementer + test-writer subagents | code + tests, reports to orchestrator |
| Review | `/review` | reviewer, evaluator, spec-auditor | verdicts; failures go back to the owner (max 3 rounds, then a human) |
| Ship | `/ship` | orchestrator | PR with a type label from `docs/pr-types.md` |
| See it through | `/pr-check` | orchestrator + lane owners | PR reviewed, every CI check green. Failures fixed at the root, not skipped. |
| Night run | `/sleep-eval` | anyone | `reports/eval-<date>.md` |
| Adopt in place | `/adopt` | orchestrator | `AGENTS.md`, `ownership.yml`, `.arch-baseline.json` (existing repo, moving forward) |
| Adopt old code | `/unslop` | archaeologist + migrators | old project moved into the template, behaviour unchanged |

The main agent **orchestrates and does not write feature code**. It delegates to subagents in `.claude/agents/`, one per service or app, and runs them in parallel where they touch different folders.

## 3. Map
| Path | What | Owner file |
|---|---|---|
| `apps/web` | Next.js web app | `apps/web/AGENTS.md` |
| `apps/mobile` | Flutter app | `apps/mobile/AGENTS.md` |
| `services/<name>` | One microservice. Owns its DB migrations. | `services/<name>/AGENTS.md` |
| `packages/contracts` | Zod schemas. The only way services and apps talk. | `packages/contracts/AGENTS.md` |
| `packages/service-kit` | Shared server bootstrap: logs, request IDs, tracing, health | — |
| `infra/` | docker, k8s (Helm), terraform (AWS) | `docs/deploying.md` |
| `tests/e2e`, `tests/contract` | Playwright and contract tests | `docs/development.md` |
| `docs/` | rules, lessons, how-tos, specs, decisions, stack guide | — |
| `research/` | findings and throwaway spikes for open questions | `research/README.md` |
| `work/` | live coordination: claims and handoffs | `docs/collaboration.md` |
| `slop/` | existing code being adopted. Drop it in, run `/unslop` | `docs/adopting-existing-code.md` |
| `ownership.yml` | which paths each lane may edit | — |

## 4. Commands
```
make doctor        # check your machine
make dev           # full stack locally (docker compose)
make test          # unit + integration
make contract      # contract tests + regenerate openapi
make e2e           # Playwright
make eval          # everything sleep-eval runs
make new-service name=billing
make adopt dir=../my-app   # overlay harness onto an existing repo (moving forward)
make claim task=012-login lane=identity
make docs-check    # line budgets, stale docs, broken links
make arch-check    # clean architecture layers and file size limits
make freshness     # pinned vs latest: node, pnpm, actions, npm majors (live)
make pr-watch      # wait for this branch's PR checks, print failing logs
```

## 5. Keep the docs alive (required, not optional)
Update in the **same PR** as the code:
- Changed how something runs, builds or deploys → `docs/development.md` or `docs/deploying.md`
- Reviewer caught a mistake → add one line to `docs/lessons.md` (`/lesson`)
- Same lesson three times → turn it into a lint rule or a hard rule, then delete the lesson
- Changed a service's purpose, endpoints or env → its `AGENTS.md`
- End of every session → update `work/handoffs/<branch>.md` (`/handoff`)

## 6. Stay current
Your training data is out of date. Before you pick or upgrade anything, check its latest version and release notes at the source, and read the docs for that version. When a tool or action has a successor, prefer it. Run `make freshness` at `/start`, before `/ship`, and in `/sleep-eval`.

Write facts, not essays. If a line wouldn't stop a future mistake, delete it.
