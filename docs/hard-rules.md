# Hard rules

Breaking one of these fails review. Hooks and CI enforce the ones marked ⚙.

1. ⚙ Never run destructive commands (`terraform destroy`, `DROP`, `TRUNCATE`, `kubectl delete`, `rm -rf` outside the repo, `docker volume rm`, `git push --force`) unless a human approved a `4-destructive` task.
2. ⚙ Edit only paths your claim's lane allows in `ownership.yml`.
3. Services talk only through `packages/contracts`. No importing another service's code. No reading another service's database.
4. A service owns its tables. Schema changes are migrations in `services/<name>/migrations`, always with a down step.
5. No real emails, payments or external calls outside production. Use the local fakes (Mailpit, payments mock).
6. Every change ships with tests: unit for logic, integration for the service, Playwright for any user-visible flow.
7. No secrets in code, logs or docs. Use `.env` locally and the secret manager in the cloud.
8. Every log line in a request carries the request ID. Use `service-kit`, never `console.log` in services.
9. ⚙ Every PR has exactly one type label from `docs/pr-types.md`, and CI checks it is high enough.
10. The orchestrator does not write feature code. It plans, delegates, reviews and merges.
11. Stop and ask a human when: the spec is unclear, a fix loop hits 3 rounds, or a task exceeds its budget.
12. Code in `research/*/spikes/` is throwaway. Never import it. Port what you need through a normal task.
13. Never change the confirmed stack without the user. Record each stack choice in `docs/decisions/`.
14. ⚙ Follow the layers in `docs/architecture.md`: services use clean architecture, web uses routes → features → lib, mobile uses MVVM. `make arch-check` must pass.
15. Keep it simple (`docs/architecture.md` § Keep it simple). The simplest change that meets the spec wins review. Clever code fails it.
16. **Use current versions, checked live.** Before choosing or upgrading a language, framework, library, action, image or tool, read its latest version and release notes from the source: registry, GitHub releases, official docs. Never rely on memory. `make freshness` shows drift. Pin exact majors.
17. ⚙ **A PR is done only when it is reviewed and every CI check is green** (`/pr-check`). Fix failures at the root on the same branch. Never skip, disable or weaken a check, test or hook to get green.
18. Every CI job has `timeout-minutes`. Waits on services have their own timeout. Nothing in CI may hang.
19. Update docs in the same PR as the code (see AGENTS.md §5).
