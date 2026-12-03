# Adopting existing code (`slop/` → template)

Rule zero: **move, don't change**. Behaviour stays identical during adoption. Bugs found go in `slop/BUGS.md` and get fixed later as normal specs.

| Phase | Who | Output | Gate to next phase |
|---|---|---|---|
| 1. Inventory | archaeologist | `docs/specs/000-adoption.md`: stack, entry points, routes, DB tables, env vars, side effects, and a map `old path → new home` | user confirms the map |
| 2. Run it | archaeologist | old app runs in compose as `legacy` (`make dev-legacy`) | it starts and serves traffic |
| 3. Safety net | archaeologist | characterization tests in `tests/legacy/`: recorded HTTP responses, Playwright screenshots, DB state after key flows | all pass against the old app |
| 4. Strangle | migrator, one slice per PR | gateway routes moved paths to the new service, the rest to `legacy` | same characterization tests pass against the new path |
| 5. Delete | migrator | removes the moved code from `slop/` | slice green for one sleep-eval |
| 6. Done | orchestrator | `slop/` holds only README.md | user signs off, `legacy` removed from compose |

## Slices
A slice is one route group or one feature with its data. Order: read-only endpoints first, then writes, then anything with side effects.

## Data
- Phase 4 keeps the old database. New services read their tables through the legacy DB at first.
- Splitting tables into a service's own schema is a separate `2-coordinated` PR with a migration and a backfill.
- Anything that sends emails, charges money or calls third parties: point it at the local fakes in characterization tests. Never replay real side effects.

## PR types during adoption
Moving a slice = `1-two-way`: flipping the gateway route back restores it. Data splits = `2-coordinated`. Deleting from `slop/` = `0-trivial` after the gate.
