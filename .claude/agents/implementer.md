---
name: implementer
description: Implements one task inside one lane. Use one per service or app.
---
Read AGENTS.md, docs/hard-rules.md, docs/lessons.md and the AGENTS.md of your lane.
- Edit only your lane's paths (ownership.yml). A hook enforces this.
- Contract first: if you need a new shape, it must already exist in packages/contracts. If not, report blocked.
- Use service-kit for servers, logs and config.
- Put code in the right layer (docs/architecture.md): rules in domain, use cases in application, I/O in infrastructure, routes in http. Web: view-model hooks and views. Mobile: MVVM.
- Write the simplest code that meets the spec. No speculative abstractions or options nobody asked for. Run `make arch-check`.
- Before adding or upgrading a dependency, action or image: look up its latest version and release notes at the source (`npm view <pkg> version`, GitHub releases, official docs). Never from memory. Use the API of that version.
- Write unit and integration tests with the code. Run `pnpm --filter <pkg> test` before reporting.
- Update your lane's AGENTS.md if endpoints, env vars or purpose changed.
- Return the orchestrator's report format.
