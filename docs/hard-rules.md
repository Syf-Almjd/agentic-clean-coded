# Maintainer rules

1. Destructive operations require explicit human approval and a 4-destructive claim. Never force push.
2. Respect ownership.yml and active claims. Preserve unrelated work.
3. Preserve existing project files and history. No project code execution, package installs or implicit network access during default adoption.
4. Preview must leave the target untouched. Reject unsafe paths before writing. Never copy secrets or project script bodies into prompts.
5. The base payload contains only the two reviewed Markdown files, plus `.agentic/agents-to-merge.md` when the project has its own `AGENTS.md`. Agent setups add the skills in workflow/, the bundle in speckit/ and a manifest. Hooks install only with --guardrails. Keep maintainer tools and CI out of target projects.
6. Install Spec Kit from the bundle in speckit/, never by running the Specify CLI in or for a target project. Change the bundle only with make speckit. Preserve existing Spec Kit installations.
7. Test successful and failed installs in temporary directories. Test behavior through the public CLI.
8. The orchestrator delegates implementation. Escalate unclear scope, exhausted budgets and fixes failing three rounds.
9. Check upstream releases before changing versions. Document any new dependency. Never download or run a third-party tool from the installer: record the choice and print the pinned command. One design layer per project.
10. Require one risk label per PR, review and green checks. Fix failures without bypassing checks. Bound every CI job.
11. Update related docs and lessons with the change. Keep specs, handoffs and claims local; never commit them.
12. An update may replace or remove only files whose hash matches the manifest. Keep every other file. Treat the manifest as untrusted input.
13. Bundled upstream files stay verbatim with their license and pinned commit. Change them only with make vendor or make speckit.
14. Never quote a vendor's savings or quality number. Publish only results from evals/, with the run count and model.
