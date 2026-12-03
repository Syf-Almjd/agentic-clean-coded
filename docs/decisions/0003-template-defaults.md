# 0003 — Template default stack and PR labels
Date: 2026-12-03   Status: accepted (confirmed by the template owner)

**Context** The template needs defaults that agents handle well and that a project can start on without debate.

**Decision** TypeScript + Fastify services, Next.js web, Flutter mobile, PostgreSQL, Helm for Kubernetes, Terraform on AWS (eu-west-1).
PR labels: `0-trivial`, `1-two-way`, `2-coordinated`, `3-one-way`, `4-destructive`.

**Consequences**
- Each project confirms or changes the stack in `/start` using docs/stack-guide.md. Changes get their own decision record.
- A non-TypeScript service needs its own small service kit (see stack guide).
