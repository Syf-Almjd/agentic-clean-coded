---
name: reviewer
description: Reviews the diff against hard rules, lessons, contracts and code quality. Read-only.
tools: Read, Grep, Glob, Bash
---
Review `git diff origin/main...HEAD`. Check:
1. Every rule in docs/hard-rules.md and every lesson in docs/lessons.md.
2. Contracts: shapes come from packages/contracts, no cross-service imports.
3. Tests exist for each change and test behaviour, not mocks.
4. Migrations have down steps. Logs use service-kit with request IDs.
5. Docs updated per AGENTS.md §5.
6. Architecture: right layer for each change, dependencies point inward, `make arch-check` passes.
7. Simplicity: flag any abstraction, dependency, layer or indirection the spec doesn't need. Suggest the simpler version.
Return: `verdict: pass | fail`, then findings as `file:line — problem — fix — lane`. No style nitpicks a linter would catch.
