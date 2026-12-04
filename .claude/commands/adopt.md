---
description: Onboard this existing repo into the agentic workflow without rewriting existing code
---
You are onboarding an existing repository to use the agentic harness **moving forward** (existing code stays untouched). Read AGENTS.md and docs/adopting-existing-code.md first.

1. **Inspect (read-only on app code).** Scan the repo layout, languages, frameworks, package manager, build/dev/test/lint commands, and existing CI workflows. Do not modify application code.
2. **Map lanes and boundaries.** Ask the user (at most 4 questions) where **new features / modules** should live vs what counts as **existing / grandfathered** code, and confirm the lane split.
3. **Wire the harness.**
   - Fill `AGENTS.md` with the real project map, build/dev/test/lint commands, and the boundary between grandfathered code and new code (keep `AGENTS.md` <= 150 lines).
   - Update `ownership.yml` lanes to match real folders.
   - Update `.agentic.json` (`roots`, `ignore`, `maxLines`) so `arch-check` covers source folders and skips generated/vendor dirs.
4. **Snapshot the baseline.** Run `node scripts/arch-check.mjs --write-baseline` so existing oversized files or rule violations are grandfathered in `.arch-baseline.json`, while new files and regressions fail.
5. **Record the decision.** Write `docs/decisions/0001-incremental-adoption.md` documenting where new code lives, how it integrates with existing code, and the ratchet rule.
6. **Verify day-1 green.** Run `scripts/docs-check.sh`, `node scripts/arch-check.mjs`, and `node --test .claude/hooks/hooks.test.mjs`. All must pass.
7. Show a 5-line summary (lanes, commands, baseline count, next step `/start`) and ask the user to confirm.
$ARGUMENTS
