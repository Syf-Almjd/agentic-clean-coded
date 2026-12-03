# 0002 — Zod as the contract source of truth
Date: 2026-12-03   Status: accepted

**Context** Services and web are TypeScript. Mobile is Flutter and cannot use Zod.

**Decision** Write contracts in Zod. Generate `openapi.json` from them with `z.toJSONSchema`. Generate the Dart client from OpenAPI.

**Consequences** One place to change a contract. Runtime validation on both sides of every call. Non-TS clients still get a typed client.
