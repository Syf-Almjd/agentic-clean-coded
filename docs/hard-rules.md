# Maintainer rules

1. Destructive operations require explicit human approval and a 4-destructive claim. Never force push.
2. Respect ownership.yml and active claims. Preserve unrelated work.
3. Preserve existing project files and history. No project code execution, package installs or implicit network access during default adoption.
4. Preview must leave the target untouched. Reject unsafe paths before writing. Never copy secrets or project script bodies into prompts.
5. The base payload contains only the two reviewed Markdown files. Keep maintainer tools, hooks and CI out of target projects.
6. Use the official Specify CLI only on explicit request. Preserve existing Spec Kit installations.
7. Test successful and failed installs in temporary directories. Test behavior through the public CLI.
8. The orchestrator delegates implementation. Escalate unclear scope, exhausted budgets and fixes failing three rounds.
9. Check upstream releases before changing versions. Document any new dependency.
10. Require one risk label per PR, review and green checks. Fix failures without bypassing checks. Bound every CI job.
11. Update related docs and lessons with the change. Keep specs, handoffs and claims local; never commit them.
