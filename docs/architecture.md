# Architecture

```
apps/web, apps/mobile ──► services/gateway ──► services/identity ──► postgres (identity schema)
                                         └──► services/notification ──► SMTP (Mailpit locally)
```
- Hybrid monorepo: `apps/` clients, `services/` microservices, `packages/` shared code, `infra/` deployment.
- Each service owns its data. No shared database layer. See `decisions/0001-hybrid-monorepo.md`.
- Contracts: Zod in `packages/contracts` is the source of truth. `make contract` generates `openapi.json`, and the Flutter client is generated from it.
- Clients call only the gateway.
