# Maintaining the installer

Read docs/hard-rules.md, docs/architecture.md and docs/lessons.md first.
Check work/claims/ and resume work/handoffs/<branch>.md if present (replace slashes with dashes).
This file guides maintainers. The base guidance lives in template/ and optional project skills live in workflow/. The bundled Spec Kit lives in speckit/ and changes only with make speckit. Opt-in hooks live in guardrails/, optional tools in tools/catalog.json and golden tasks in evals/.

- This repository is a template. Specs, handoffs and claims are local and ignored by Git. Never commit them.
- Record scope and acceptance checks in docs/specs/. Coordinate lanes in ownership.yml with make claim task=ID lane=LANE.
- The orchestrator delegates feature code and tests separately, reviews the diff against the spec and coordinates fixes. Stop after three failed rounds or when the budget is exceeded.
- Keep the installer dependency-free. Check upstream docs, release notes and versions before changing pins.
- Run make check and make freshness. For changes to integration behavior run make integration with the supported Specify CLI on PATH.
- Update docs with behavior changes, record review lessons, release claims and update the branch handoff before finishing.
- Follow docs/pr-types.md for PRs. Verify every check on the pushed commit and resolve failures at the source.
