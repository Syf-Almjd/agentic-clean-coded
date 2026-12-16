# Developing locally

Use Bash, Git, Make and Node.js 26. Run commands from the checkout root. There is no package installation step for the offline tests.

- `make check` runs the CLI, hook and script tests, documentation checks and payload checks.
- `make integration` exercises all three integrations with the real [Specify CLI](adopting-existing-code.md). Run it in a temporary environment with the CLI on PATH.
- `make freshness` compares Node, actionlint and Actions with upstream versions. Check the [Spec Kit release](https://github.com/github/spec-kit/releases/latest) before updating the CLI pin in CI and the adoption guide.
- `make eval` runs local checks and strict freshness checks. It requires network access.
- `make pr-watch` follows a pull request with gh and jq.

The sleep-eval Actions workflow runs `make eval` on this installer. The [sleep-eval skill](../workflow/sleep-eval/SKILL.md) runs inside an adopting project's agent. Scheduling that review requires a scheduler in the user's agent.

For manual testing, use a throwaway checkout with existing instructions. Compare its entire working tree before and after preview, install twice and verify that no existing content changed. Test a project path containing spaces.
