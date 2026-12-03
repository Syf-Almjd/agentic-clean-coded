# 0001 — Hybrid monorepo with database per service
Date: 2026-12-03   Status: accepted

**Context** Many agents and people work in parallel. A shared database layer forces every schema change through one place and causes collisions.

**Decision** `apps/` for clients, `services/` for microservices that each own their migrations, `packages/contracts` (Zod) as the only coupling, `infra/` for docker, Helm and Terraform (AWS).

**Consequences**
- One lane per service, so subagents rarely conflict.
- Cross-service reads go through APIs or events, never SQL.
- Contract changes are `2-coordinated` and land first.
