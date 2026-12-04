# Changelog

## v0.3.0 — 2026-12-04
Use the agent workflow in a repository you already have, without rewriting it.

### Adopt in place
- `scripts/adopt.sh <dir>` (or `make adopt dir=…`) copies the harness into an existing repo. It never overwrites your files unless you pass `--force`. `--dry-run` previews.
- `/adopt` maps your folders, commands and lanes, and records where new code goes.
- `.arch-baseline.json` grandfathers existing violations. Grandfathered files may not grow; new code is checked strictly. `arch-check --changed <ref>` checks only your branch.
- A standalone `agentic-checks` workflow runs the harness checks and the PR risk label.

### Checks
- `arch-check` rejects `console.*` in service layers, covers JavaScript, Python and Go line limits, and reads `.agentic.json`.
- `docs-check` now fails on broken links (it only printed them before).
- `pr-type-detect` recognises tests in more languages and a root `migrations/` folder.
- Script tests run in `make test`, CI and the nightly eval.

### Fixes
- Ownership lanes match whole path segments: a lane for `src/api` no longer allows `src/api-v2`.
- The handoff reminder fires for code in any folder, not only `apps/`, `services/`, `packages/` and `infra/`.
- `freshness` no longer lets one workflow's pin hide an older pin of the same action.
- New services are scaffolded with current dependency versions.
- Hook tests use their own lane fixture, so they pass in a repo with different lanes.

## v0.2.0 — 2026-12-03
Agents now check versions live and see every PR through CI. The toolchain is on the latest releases. All code-scanning alerts are fixed.

### Agent workflow
- `/pr-check`: after opening a PR, review it, watch every check with `scripts/pr-watch.sh`, and fix failures at the root on the same branch. Never skip or weaken a check. The watcher waits for the required workflows on the head commit, prints failing job logs as soon as a job fails, and stops when a PR is merged or closed.
- `make freshness`: compares Node, pnpm, every GitHub Action, actionlint and npm packages with the latest releases, read live. Runs in `/start`, `/ship` and the nightly eval (strict).
- New hard rules: use current versions checked at the source, a PR is done only when reviewed and green, and every CI job has a timeout.

### Toolchain
- pnpm 12, Node 26 LTS (`.node-version`), TypeScript 7, Vitest 5, nodemailer 10, OpenTelemetry 0.302, Stryker 10
- `pnpm/setup` v3 replaces setup-node and action-setup. checkout v7, upload-artifact v7, codeql v4, and latest majors throughout.
- actionlint 1.7.12 lints every workflow. Every job has a timeout, and stack startup gives up after 3 minutes.

### Security
- Identity rate-limits login per account (5/min per client IP + email) and per client (20/min), and registration (10/min per IP), with `@fastify/rate-limit`. Counters are per pod: the limit is multiplied by replicas unless you add the Redis store.
- `TRUST_PROXY` is a hop count or a proxy list. `true` is refused, because it trusts the client-written leftmost `x-forwarded-for` entry. The gateway forwards the IP its ingress saw, not one the client wrote.
- Identity and notification are no longer published on host ports in compose. The Helm chart gains a NetworkPolicy (`networkPolicy.allowFrom`): only the gateway reaches identity, only identity reaches notification.
- Notification renders templates through an explicit switch. Request input never selects a function.
- service-kit keeps 4xx statuses from framework and plugin errors instead of returning 500. Only Fastify's own `FST_` messages are shown; other 4xx messages are replaced.

### Fixes
- Fastify `LogController` replaces the deprecated `requestIdLogLabel`, with a test proving logs carry request IDs
- Superseded PR #1 closed. The risk-label check skips draft PRs.
- `pr-watch` stops if a required workflow hasn't started 3 minutes after a push, instead of waiting for the full timeout

## v0.1.1 — 2026-12-03
Fixes found by running the full stack in CI for the first time. CI is now green end to end: unit, Postgres integration, contract, Docker stack, Playwright on desktop and mobile, and chaos.

- Service images copy shared packages instead of symlinking them, and a `.dockerignore` keeps builds clean
- Empty environment variables count as unset, so optional settings like `LEGACY_URL` no longer crash the gateway
- Hook tests run on Node 22
- E2E role queries are scoped to main content, because Next.js adds its own hidden alert element
- Linux visual baselines, plus a `visual-baselines` workflow to refresh them
- Postgres integration tests now run in CI
- CI prints every service's logs when the stack fails to start

## v0.1.0 — 2026-12-03
First release.

### Workflow
- `/start` interview with a build-only or research-then-build track and an agent-friendly stack proposal the user confirms
- `/research`, `/plan`, `/build`, `/review`, `/ship`, `/sleep-eval`, `/unslop`, `/claim`, `/handoff`, `/lesson`
- 9 subagents, including a blind evaluator, a spec auditor, an archaeologist and a migrator for adopting old code
- Five PR risk labels, detected from the diff in CI

### Safety and collaboration
- Hooks block destructive commands and edits outside a claimed lane, and remind agents to write handoffs
- One claim file per task, handoffs per branch, and a lessons log that merges without conflicts

### Code
- Clean architecture across services, routes → features → lib on web, MVVM on mobile, enforced by `make arch-check`
- Sample identity, notification and gateway services. Next.js web and Flutter mobile apps.
- Zod contracts with generated OpenAPI, contract tests, characterization tests, Playwright, mutation and chaos tests
- Docker Compose, a generic Helm chart, and Terraform for AWS (VPC, EKS, RDS, ECR)
- CI, PR previews, nightly eval, weekly template sync, Dependabot and CodeQL
