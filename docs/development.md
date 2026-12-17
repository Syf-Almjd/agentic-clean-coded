# Developing locally

Use Bash, Git, Make and Node.js 26. Run commands from the checkout root. There is no package installation step for the offline tests.

- `make check` runs the CLI, hook and script tests, documentation checks and payload checks.
- `make integration` compares the bundled Spec Kit with fresh output from the real Specify CLI for all three agents. Put the pinned version on PATH first with `uv tool install specify-cli --from git+https://github.com/github/spec-kit.git@v1.5.1`.
- `make speckit` regenerates [speckit/](../speckit/UPSTREAM.md) with the Specify CLI on PATH. To upgrade, read the release notes, install the new CLI, run it, update the version in UPSTREAM.md, CI and this page, then review the diff.
- `make freshness` compares Node, actionlint, Actions, Spec Kit and bundled skills with upstream versions. Optional tools are listed for information and never fail the check.
- `make vendor` refreshes the bundled third-party skills listed in `tools/sources.json`. Read the diff as untrusted text before accepting it, then run the evals.
- `make evals` scores the workflow on small sample projects. It runs real agents and uses your quota. See [the guide](../evals/README.md).
- `make eval` runs local checks and strict freshness checks. It requires network access.
- `make pr-watch` follows a pull request with gh and jq.

The sleep-eval Actions workflow runs `make eval` on this installer. The [sleep-eval skill](../workflow/sleep-eval/SKILL.md) runs inside an adopting project's agent. Scheduling that review requires a scheduler in the user's agent.

For manual testing, use a throwaway checkout with existing instructions. Compare its entire working tree before and after preview, install twice and verify that no existing content changed. Test a project path containing spaces.

## Releasing

Set `VERSION`, because updates compare it. Check every pin in `tools/catalog.json` by running its install command in a throwaway project. Describe changed, renamed and removed skills in the release notes, since `/update-brain` shows them to users. Test an update from the previous release.

## Usage count

`.github/workflows/usage.yml` reads GitHub's clone traffic once a day. GitHub keeps only 14 days, so the job saves each day in `clones.json` on the `usage` branch and writes the total to `usage.json`, which the README badge reads. Keep that branch. Reading traffic needs push access: if the workflow token is refused, add a fine-grained token with Administration read access as the `TRAFFIC_TOKEN` secret.
