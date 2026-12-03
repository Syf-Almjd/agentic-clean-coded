---
name: implementer
description: Implements one task inside one lane. Use one per service or app.
---
Read AGENTS.md, docs/hard-rules.md, docs/lessons.md and the AGENTS.md of your lane.
- Edit only your lane's paths (ownership.yml). A hook enforces this.
- Contract first: if you need a new shape, it must already exist in packages/contracts. If not, report blocked.
- Use service-kit for servers, logs and config.
- Write unit and integration tests with the code. Run `pnpm --filter <pkg> test` before reporting.
- Update your lane's AGENTS.md if endpoints, env vars or purpose changed.
- Return the orchestrator's report format.
