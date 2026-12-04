# Architecture

```
apps/web, apps/mobile ──► services/gateway ──► services/identity ──► postgres (identity tables)
                                         └──► services/notification ──► SMTP (Mailpit locally)
```
Monorepo: `apps/` clients, `services/` microservices, `packages/` shared code, `infra/` deployment.
Each service owns its data. Services talk only through `packages/contracts` (Zod → OpenAPI). Clients call only the gateway.

## Clean architecture: dependencies point inward
`make arch-check` enforces every rule below. CI fails on any break.

### Existing codebases (baseline & ratchet)
Repos adopting this workflow in place (`docs/adopting-existing-code.md`) record existing violations in `.arch-baseline.json` via `node scripts/arch-check.mjs --write-baseline`. Grandfathered files stay green as long as they don't grow or add violations; new files are enforced strictly. Use `--changed origin/main` to check only files touched on a branch.

### Services
| Layer | Folder | Holds | May import |
|---|---|---|---|
| Domain | `src/domain/` | entities, rules, domain errors. Pure functions. | nothing outside domain |
| Application | `src/application/` | one file per use case, plus `ports.ts` (interfaces it needs) | domain |
| Infrastructure | `src/infrastructure/` | adapters that implement ports: DB, SMTP, HTTP clients, hashing | application ports, libraries |
| HTTP | `src/http/` | routes: contract in → use case → contract out. Maps domain errors to HTTP. | application, contracts, service-kit |
| Composition | `src/app.ts`, `src/main.ts` | wires real adapters (main) or fakes (tests) | everything |

Reference: `services/identity`. Exception: `services/gateway` has no business logic, so it stays flat.

### Web (Next.js): routes → features → lib
`app/` routes compose features. `features/<name>/use-<name>.ts` is the view-model, `*.tsx` are views. `lib/api.ts` is the only network code.

### Mobile (Flutter): MVVM
`<name>_view.dart` widgets → `<name>_view_model.dart` (`ChangeNotifier`) → `lib/data/` API client. `main.dart` is the composition root.

## Keep it simple
Simple code is code the next agent can change safely. These are review criteria, and the measurable ones are checked.
1. **No layer you don't need.** A service with no business logic stays flat (see gateway). Add layers when logic arrives.
2. **No abstraction before the second real use.** One implementation doesn't need an interface, unless it's a port to I/O.
3. **Files ≤ 300 lines** (checked). Functions short enough to read without scrolling. Split by responsibility, not by size alone.
4. **Plain code over clever code.** No metaprogramming, no deep inheritance, no generic frameworks inside the app.
5. **No new dependency** without a line in the PR saying why the standard library or an existing dependency isn't enough.
6. **Name things after the domain** (`registerUser`, not `handleData`). A name that needs a comment is the wrong name.
7. **Delete before you add.** Dead code, unused exports and commented-out code are removed in the same PR.
