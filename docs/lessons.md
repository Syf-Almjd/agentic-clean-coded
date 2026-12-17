# Lessons

One line per lesson: `- YYYY-MM-DD [area] what went wrong → what to do instead (seen: N)`.
Seen 3 times → turn it into a lint rule or hard rule and delete it here.
This file merges with `merge=union`, so parallel PRs don't conflict. Append only.

- 2026-12-03 [tests] Agent tests asserted the mock, not the behaviour → assert on outputs and side effects; mutation score must stay ≥ 60% (seen: 1)
- 2026-12-03 [contracts] Response shape changed without updating `packages/contracts` → change the schema first, then the service (seen: 1)
- 2026-12-03 [mobile] Widget test tapped the AppBar title, not the button, both read "Create account" → find by widget type: `find.widgetWithText(FilledButton, ...)` (seen: 1)
- 2026-12-03 [e2e] Next.js adds a hidden route announcer with role="alert", so page-wide `getByRole("alert")` matched twice → scope to `page.getByRole("main")` (seen: 1)
- 2026-12-03 [ci] `node --test <folder>` works on Node 26 but not 22 → pass the test file path (seen: 1)
- 2026-12-03 [ci] Turbo hides env vars from tasks, so Postgres tests silently skipped in CI → list them in `passThroughEnv` (seen: 1)
- 2026-12-03 [docker] `pnpm deploy --legacy` symlinks workspace packages to the source tree, breaking images → `injectWorkspacePackages: true` and plain `deploy` (seen: 1)
- 2026-12-03 [ci] `docker compose up --wait` hung for an hour on a crash-looping container → always set `--wait-timeout` and job `timeout-minutes` (seen: 1)
- 2026-12-03 [scripts] Editing a long-running bash script corrupted the copy already running (bash reads lazily) → wrap the body in `main() { ... }; main "$@"` (seen: 1)
- 2026-12-03 [ci] pr-watch said green while only an instantly-skipped workflow had run, and a fix was pushed to an already-merged PR → wait for the required workflows on the head commit, and check the PR is still open before pushing (seen: 1)
- 2026-12-04 [tests] `node --test` spawned inside `node --test` exits 0 even when it fails → delete `NODE_TEST_CONTEXT` from the child env (seen: 1)
- 2026-12-04 [scripts] `printf "%s" "a\n"` writes a literal backslash-n into the file → use `$'a\n'` and assert the file's exact content (seen: 1)
- 2026-12-04 [scripts] A check that swallows a failed `git diff` passes with nothing checked → exit non-zero when the input can't be computed (seen: 1)
- 2026-12-16 [tests] URL paths broke in checkouts with spaces and integrations left temp projects behind → use fileURLToPath and test cleanup callbacks (seen: 1)
- 2026-12-16 [docs] A README image became a 404 when its asset was removed during a rewrite → check local image paths when changing repository assets (seen: 1)
- 2026-12-16 [ci] A README rewrite linked to deleted docs and the actionlint Docker pull failed authentication → run docs-check before pushing and use the checksummed upstream actionlint release (seen: 1)
- 2026-12-16 [docs] Visual README diagrams can hide the actual setup path from text readers → pair each illustration with alt text and a short text explanation (seen: 1)
- 2026-12-16 [docs] A copyable onboarding prompt stopped at base guidance while the page promised commands → have it request supported skills and report only commands verified after installation (seen: 1)
- 2026-12-16 [docs] Gradient cards made README diagrams feel generic → use flat colors, restrained type and direct information hierarchy (seen: 1)
- 2026-12-16 [docs] The original banner shows slash commands that newer installs lack → label the historical workflow and link to current skills beside it (seen: 1)
- 2026-12-16 [installer] The banner and agent menus drifted apart → verify each named skill in all supported project directories through the public CLI (seen: 1)
- 2026-12-17 [installer] Spec Kit sat behind a separate flag and an extra CLI, so the README setup never installed it → bundle what the template promises and test the documented setup command for it (seen: 1)
- 2026-12-17 [skills] The bundled ship skill never loaded in Claude Code because the host reserves that name → check the host's reserved command names before naming a skill (seen: 1)
- 2026-12-17 [evals] Both eval arms sent the same prompt, so the workflow under test was installed but never used → make the treated arm follow the skill it measures and save the exact prompt (seen: 1)
- 2026-12-17 [ci] the Spec Kit CLI writes its manifest in directory order, so output made on macOS failed the Linux comparison → compare entries, not their order (seen: 1)
- 2026-12-17 [ci] Code search with a restricted token returns zero hits instead of an error → search a known match first and fail when it is missing (seen: 1)
- 2026-12-17 [ci] gh pr checks --watch returned while checks were pending, and a PR was merged before CI finished → merge only after gh pr checks shows no pending or failed check (seen: 1)
