# Development

## Setup
```
make doctor     # node 24+ (26 LTS pinned in .node-version), pnpm, docker, dart/flutter, terraform, helm
cp .env.example .env
pnpm install
make dev        # postgres, mailpit, jaeger, all services, web
```
| URL | What |
|---|---|
| http://localhost:3000 | web |
| http://localhost:8080 | gateway (all API calls go here) |
| http://localhost:8025 | Mailpit, every email sent locally |
| http://localhost:16686 | Jaeger, traces across services |

## Testing
| Kind | Where | Run | Required when |
|---|---|---|---|
| Unit | `services/*/src/**/*.test.ts` | `make test` | any logic |
| Integration | `services/*/test/` | `make test` | any endpoint or DB change |
| Contract | `tests/contract` | `make contract` | any schema or endpoint change |
| E2E | `tests/e2e` | `make e2e` | any user-visible flow |
| Visual | `tests/e2e/*.visual.spec.ts` | `make e2e` | any UI change |
| Mutation | Stryker per service | `make mutation` | nightly; score ≥ 60% |
| Chaos | `scripts/chaos.sh` | `make chaos` | nightly |
| Hook & script | `.claude/hooks/`, `scripts/` | `make hooks-test scripts-test` | any hook or script change |

Visual baselines are Linux screenshots made in CI. After an intended UI change: `gh workflow run visual-baselines`, then `gh run download -n visual-baselines -D tests/e2e` and commit them.

## Debugging
1. Every response has an `x-request-id` header. Search logs for it: `make logs id=<id>`.
2. Open Jaeger and search the same ID to see the call across services.
3. `make doctor` for environment problems.

## CI
- Every PR runs: workflow lint (actionlint), build, typecheck, unit, Postgres integration, contract, architecture, docs, hooks, then the Docker stack with Playwright and chaos.
- `make pr-watch` waits for your PR's checks and prints failing logs. Fix at the root and push again.
- Versions: Node from `.node-version`, pnpm from `packageManager`. Both are read by CI (`pnpm/setup`) and Docker.

## Adding things
- New service: `make new-service name=billing`, then add it to `ownership.yml` and `infra/docker/compose.yml`.
- Existing repo (moving forward): `make adopt dir=../my-app`, then `/adopt` inside that repo. Refresh architecture baseline with `node scripts/arch-check.mjs --write-baseline` (or scope with `--changed origin/main`).
- New endpoint: schema in `packages/contracts` → `make contract` → implement → tests.
