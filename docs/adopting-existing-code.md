# Adopting existing code

Two paths, depending on whether you want to keep your repo as-is and use this moving forward, or move your old code into the full monorepo template.

| Goal | Path | Existing code |
|---|---|---|
| Keep your current repo and code; use this workflow for new work | **Path A: Adopt in place** (`scripts/adopt.sh` + `/adopt`) | Untouched; grandfathered in `.arch-baseline.json` |
| Move an old app into this monorepo, gateway and infra | **Path B: Strangler migration** (`slop/` + `/unslop`) | Moved slice by slice behind the gateway |

---

## Path A: Use moving forward in place (`scripts/adopt.sh` + `/adopt`)

Use this when you already have a live repository and don't want to rewrite or relocate it today.

### 1. Overlay the harness
From a clone of this template:
```bash
scripts/adopt.sh /path/to/your-repo --dry-run   # preview first
scripts/adopt.sh /path/to/your-repo             # or: make adopt dir=/path/to/your-repo
```
This copies only the agentic harness (`.claude/`, `docs/`, `work/`, `research/`, `scripts/`, PR template, standalone `.github/workflows/agentic-checks.yml`, starter `AGENTS.md`, `CLAUDE.md`, `ownership.yml`, `.agentic.json`, `.gitattributes`). Existing project files (`README.md`, `package.json`, `Makefile`, `src/`, existing CI) are **never overwritten** unless you pass `--force`.

It also runs `node scripts/arch-check.mjs --write-baseline`, writing `.arch-baseline.json` so existing oversized files and rule violations are grandfathered. In an adopted repo (`"mode": "incremental"` in `.agentic.json`), `docs-check` only warns about long, missing or broken docs. So the harness checks are green on day 1.

Create the five risk labels once, or the `pr-type` check fails:
```bash
for l in 0-trivial 1-two-way 2-coordinated 3-one-way 4-destructive; do gh label create "$l"; done
```

### 2. Tailor to your repo
Open your agent in your repo and run **`/adopt`**. It reads your codebase (without changing app code), fills in your real folder map and build/test commands in `AGENTS.md`, maps lanes in `ownership.yml`, configures `.agentic.json`, and records where new code lives in `docs/decisions/0001-incremental-adoption.md`.

### 3. Day-to-day rules moving forward
- **New features**: run `/start` → `/plan` → `/build` → `/review` → `/ship` → `/pr-check`. New files must follow clean architecture and stay ≤ 300 lines.
- **Existing code**: leave it alone unless a spec asks to touch it.
- **Ratchet rule**: if you edit a grandfathered file, it may not grow past its line count in `.arch-baseline.json` or add new violations. When you shrink one below 300 lines, run `node scripts/arch-check.mjs --write-baseline` to lock in the win.
- **Scoped checks**: `node scripts/arch-check.mjs --changed origin/main` checks only files changed on your branch.

---

## Path B: Migrate into the full template (`slop/` → template)

Rule zero: **move, don't change**. Behaviour stays identical during adoption. Bugs found go in `slop/BUGS.md` and get fixed later as normal specs.

| Phase | Who | Output | Gate to next phase |
|---|---|---|---|
| 1. Inventory | archaeologist | `docs/specs/000-adoption.md`: stack, entry points, routes, DB tables, env vars, side effects, and a map `old path → new home` | user confirms the map |
| 2. Run it | archaeologist | old app runs in compose as `legacy` (`make dev-legacy`) | it starts and serves traffic |
| 3. Safety net | archaeologist | characterization tests in `tests/legacy/`: recorded HTTP responses, Playwright screenshots, DB state after key flows | all pass against the old app |
| 4. Strangle | migrator, one slice per PR | gateway routes moved paths to the new service, the rest to `legacy` | same characterization tests pass against the new path |
| 5. Delete | migrator | removes the moved code from `slop/` | slice green for one sleep-eval |
| 6. Done | orchestrator | `slop/` holds only README.md | user signs off, `legacy` removed from compose |

### Slices
A slice is one route group or one feature with its data. Order: read-only endpoints first, then writes, then anything with side effects.

### Data
- Phase 4 keeps the old database. New services read their tables through the legacy DB at first.
- Splitting tables into a service's own schema is a separate `2-coordinated` PR with a migration and a backfill.
- Anything that sends emails, charges money or calls third parties: point it at the local fakes in characterization tests. Never replay real side effects.

### PR types during adoption
Moving a slice = `1-two-way`: flipping the gateway route back restores it. Data splits = `2-coordinated`. Deleting from `slop/` = `0-trivial` after the gate.
