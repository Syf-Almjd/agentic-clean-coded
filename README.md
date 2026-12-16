<p align="center">
  <img src=".github/assets/banner.svg" alt="agentic-clean-coded: the monorepo template where people and AI agents ship together" width="100%">
</p>

<p align="center">
  <a href="https://github.com/Syf-Almjd/agentic-clean-coded/generate"><img alt="Use this template" src="https://img.shields.io/badge/Use%20this-template-3fb950?style=for-the-badge&logo=github"></a>
</p>

<p align="center">
  <a href="https://github.com/Syf-Almjd/agentic-clean-coded/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Syf-Almjd/agentic-clean-coded/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/Syf-Almjd/agentic-clean-coded/releases"><img alt="Release" src="https://img.shields.io/github/v/release/Syf-Almjd/agentic-clean-coded?color=3fb950"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
  <a href="https://github.com/Syf-Almjd/agentic-clean-coded/commits/main"><img alt="Last commit" src="https://img.shields.io/github/last-commit/Syf-Almjd/agentic-clean-coded"></a>
  <a href="https://github.com/Syf-Almjd/agentic-clean-coded/stargazers"><img alt="Stars" src="https://img.shields.io/github/stars/Syf-Almjd/agentic-clean-coded?style=flat"></a>
  <img alt="Works with Claude Code, Codex, Cursor" src="https://img.shields.io/badge/agents-Claude%20%C2%B7%20Codex%20%C2%B7%20Cursor-8b949e">
  <img alt="TypeScript, Flutter, Terraform" src="https://img.shields.io/badge/stack-TypeScript%20%C2%B7%20Flutter%20%C2%B7%20Terraform-8b949e">
</p>

<p align="center">
  <b>Type <code>/start</code>. Answer a few questions. Agents plan, build, test and review. You approve and merge.</b>
</p>

---

## Why this exists

AI agents write code fast. Without structure, they also write it inconsistently, step on each other and leave nothing for the next session to build on. This template gives them the same things a good engineering team has:

| Problem with agents | What this template does |
|---|---|
| They start coding before they understand | `/start` interviews you and writes a spec. Nothing gets built until you approve the plan. |
| Work that looks right but doesn't run | A **blind evaluator** writes acceptance tests from the spec *before* seeing the code, then runs the real app. |
| Agents overwrite each other | Each task is claimed in its own file. A hook keeps each agent inside its own folders. |
| Messy, over-engineered code | Clean architecture is enforced by `make arch-check`. "Keep it simple" is a hard rule and a review criterion. |
| Dangerous commands | A hook blocks `terraform destroy`, `DROP TABLE`, force-pushes and more, unless a human approved it. |
| Risky merges look like safe ones | Every PR carries one of **five risk labels**. CI reads the diff and rejects a label that's too low. |
| Each session forgets the last | Handoff files, a lessons log that turns repeat mistakes into rules, and docs kept under strict line limits. |

## Quick start

```bash
# 1. Create your project: click "Use this template" above, or
pipx run copier copy gh:Syf-Almjd/agentic-clean-coded my-project

# 2. Run it
cd my-project
make doctor && make install && make dev     # web :3000 · api :8080 · mail :8025 · traces :16686

# 3. Build with agents (Claude Code shown; any AGENTS.md-aware agent works)
claude
> /start
```

**Already have an existing project?** You have two options ([docs/adopting-existing-code.md](docs/adopting-existing-code.md)):
- **Keep your repo and use this moving forward (no rewrite):** run `scripts/adopt.sh /path/to/your-repo` (or `make adopt dir=../your-repo`), then open your agent and run **`/adopt`**. Existing code is grandfathered in `.arch-baseline.json`; new code follows the rules from day 1.
- **Migrate an old app into this full template:** copy it into [`slop/`](slop/) and run **`/unslop`**. Agents move it piece by piece, and snapshot tests prove nothing changed.

## How it works

```mermaid
flowchart LR
    S["/start<br/>interview + spec"] --> R{"research<br/>needed?"}
    R -- yes --> RS["/research<br/>parallel researchers"] --> P
    R -- no --> P["/plan<br/>you confirm"]
    P --> B["/build<br/>one subagent per lane"]
    B --> V["/review<br/>reviewer · blind evaluator · spec auditor"]
    V -- "fail (max 3 rounds)" --> B
    V -- pass --> SH["/ship<br/>PR + risk label"]
    SH --> H(["human merges"])
```

The main agent **orchestrates and never writes feature code**. It splits work by lane (one service or app each), runs subagents in parallel, collects their reports and sends failures back to whoever owns them.

| Command | What it does |
|---|---|
| `/start` | Asks **build only** or **research then build**, interviews you, proposes an agent-friendly stack for you to confirm, writes the spec |
| `/research` | Splits open questions across parallel researcher agents. You choose from an options table. |
| `/plan` | Tasks per lane with budgets and expected risk labels. You confirm. |
| `/build` | Claims tasks, runs implementer and test-writer subagents in parallel |
| `/review` | Reviewer, blind evaluator and spec auditor. Failures go back to the owner. |
| `/ship` | Runs every check, picks the risk label, opens the PR. Never merges. |
| `/sleep-eval` | Full unattended run: build, unit, contract, E2E, visual, chaos and mutation tests. Writes one report. |
| `/adopt` | Onboards an existing repo in place (moving forward) without rewriting current code |
| `/unslop` | Adopts an existing codebase from `slop/` into the template without changing its behaviour |
| `/claim` · `/handoff` · `/lesson` | Coordination between people and agents |

## Five PR risk labels

| Label | Meaning | Merge rule |
|---|---|---|
| `0-trivial` | No runtime effect: docs, tests, styles, research | Auto-merge when green |
| `1-two-way` | Revert fully restores the old state | 1 approval |
| `2-coordinated` | Reversible, but rollback needs ordered steps: migrations, contracts, mobile releases | 1 approval + rollback plan |
| `3-one-way` | Can't be undone: sends emails, charges money, publishes data | Senior approval + staging proof |
| `4-destructive` | Deletes data or infrastructure | 2 approvals, verified backup, a human runs it |

CI detects the minimum label from the diff, so a migration can't sneak in as `1-two-way`. Details: [docs/pr-types.md](docs/pr-types.md).

## Architecture

```
apps/          web (Next.js) · mobile (Flutter, MVVM)
services/      identity · notification · gateway         ← each owns its own data
packages/      contracts (Zod → OpenAPI) · service-kit · config
infra/         docker (compose) · k8s (one Helm chart) · terraform (AWS: VPC, EKS, RDS, ECR)
tests/         e2e (Playwright) · contract · legacy (characterization)
docs/          hard rules · lessons · architecture · stack guide · specs · decisions
research/      findings and throwaway spikes
work/          live claims and handoffs
slop/          your old code, waiting to be adopted
```

Every service follows the same clean architecture, and `make arch-check` fails CI when a dependency points the wrong way:

```mermaid
flowchart LR
    HTTP["http<br/>routes, validation"] --> APP["application<br/>use cases + ports"]
    APP --> DOM["domain<br/>pure rules"]
    INFRA["infrastructure<br/>db, smtp, http clients"] -. implements .-> APP
```

The web app uses **routes → features (view-model hooks + views) → lib/api**. The mobile app uses **MVVM**. [`services/identity`](services/identity) is the reference implementation. Full rules, including the seven **keep it simple** rules: [docs/architecture.md](docs/architecture.md).

## Tech stack

| Area | Technology |
|---|---|
| Web app | Next.js, React, TypeScript |
| Mobile app | Flutter (MVVM) |
| Services | TypeScript on Node.js (Fastify rate limiting, `pg`, `jose`), Zod contracts, OpenAPI generation |
| Monorepo tooling | pnpm workspaces, Turborepo, Copier (project generation) |
| Testing | Vitest, Playwright (E2E and visual), contract tests, Stryker (mutation), chaos scripts |
| Infrastructure | Docker Compose, Kubernetes (one Helm chart), Terraform on AWS (VPC, EKS, RDS, ECR) |
| Observability | OpenTelemetry tracing, request IDs, Jaeger and Mailpit in the local stack |
| CI | GitHub Actions (CI, CodeQL, PR previews, nightly eval, template sync, visual baselines) |
| Agent harness | `AGENTS.md`, Claude Code slash commands and subagents, safety hooks, MCP config |

## What's in the box

<table>
<tr><td valign="top" width="50%">

**For agents**
- [`AGENTS.md`](AGENTS.md): one entry point for every agent and model
- 13 slash commands, 9 specialised subagents
- Safety hooks with their own tests
- Lane ownership, claims, handoffs and budgets
- Lessons log that turns into lint rules
- Stack guide: languages agents are fast and accurate in

</td><td valign="top">

**For production**
- Request IDs and OpenTelemetry tracing in every service
- Zod contracts validated at both ends of every call
- Mailpit, so no real email leaves your machine
- Postgres migrations with down steps
- Helm chart with probes, autoscaling and migration jobs
- Terraform for dev, staging and prod
- CI, PR previews, nightly eval and weekly template sync

</td></tr>
</table>

## Make commands

```text
make doctor       check tools, daemon, ports         make e2e          Playwright against the stack
make dev          full stack locally                 make eval         everything /sleep-eval runs
make test         build, typecheck, unit tests       make arch-check   architecture and file size limits
make contract     regenerate OpenAPI, contract tests make docs-check   doc budgets, links, stale handoffs
make logs id=…    one request across all services    make new-service  scaffold a layered service
make adopt dir=…  overlay harness on existing repo   make pr-watch     watch PR checks, print failing logs
```

## Docs

| Read this | When |
|---|---|
| [AGENTS.md](AGENTS.md) | Always first, for agents and people |
| [docs/hard-rules.md](docs/hard-rules.md) | Rules that fail review |
| [docs/architecture.md](docs/architecture.md) | Layers, dependency rule, keep it simple |
| [docs/collaboration.md](docs/collaboration.md) | Many people, many agents, one repo |
| [docs/stack-guide.md](docs/stack-guide.md) | Picking languages and frameworks |
| [docs/adopting-existing-code.md](docs/adopting-existing-code.md) | Moving an old codebase in |
| [docs/development.md](docs/development.md) · [docs/deploying.md](docs/deploying.md) | Running, testing, debugging, shipping |

## Roadmap

See [ROADMAP.md](ROADMAP.md). Highlights: Go and Python service kits, an event bus with the outbox pattern, a model benchmark that replays past specs, and a cost dashboard per task.

## Contributing

Issues and PRs are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md). Every PR needs one risk label, and agents follow the same rules as people.

## License

[MIT](LICENSE)

## More projects

- [Ravel](https://github.com/Syf-Almjd/Ravel): zero-trust security gateway for LLM agents
- [flutter_clean_coded](https://github.com/Syf-Almjd/flutter_clean_coded): feature-first Clean Architecture starter
- [dart_secure](https://github.com/Syf-Almjd/dart_secure): Flutter security toolkit on pub.dev
- [uiflow](https://github.com/Syf-Almjd/uiflow): Flutter UI toolkit on pub.dev

## Author

Built by **Saif Almajd**, full-stack and AI engineer. GitHub: [@Syf-Almjd](https://github.com/Syf-Almjd).
