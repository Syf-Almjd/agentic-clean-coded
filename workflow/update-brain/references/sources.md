# Verified sources

Use these and nothing else for versions, formats and recommendations. A blog post, search result or popular fork can point to a question, not answer it.

| Subject | Source |
| --- | --- |
| This setup | https://github.com/Syf-Almjd/agentic-clean-coded (releases, `VERSION`, `tools/`) |
| Claude Code | https://code.claude.com/docs and https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md |
| Codex | https://developers.openai.com/codex and https://github.com/openai/codex/releases |
| GitHub Copilot | https://docs.github.com/copilot |
| Spec Kit | https://github.com/github/spec-kit/releases |
| Interview, TDD, review, debug and other base skills | https://github.com/mattpocock/skills |
| Ponytail | https://github.com/DietrichGebert/ponytail/releases |
| Caveman | https://github.com/JuliusBrussee/caveman/releases |
| Optional tools | the `repo` field of each entry in the new `tools/catalog.json` |

Before trusting a repository, check that the owner and name match exactly, it is not archived or moved, and the license still allows this use. Report a changed owner, license or install method as a risk and do not update that item until the user decides.

Bundled skills are updated through this setup's releases, where they are reviewed and tested together. If an upstream skill is newer than the bundled one, mention it. Do not copy it over the bundled file, because the next update would then treat it as a local edit.

## First update

Projects set up before version 0.5 have no `.agentic/workplace.json`, so the installer cannot tell its own files from edited ones.

1. Clone the source and also check out tag `v0.4.0` in a second temporary folder.
2. Compare the project's `start`, `research`, `plan`, `build`, `review`, `ship` and `sleep-eval` skill folders with `workflow/` in that tag.
3. Show the user which are identical and which were edited. Offer to remove the identical ones and to save edited ones elsewhere for merging.
4. After approval, run the normal setup with `--workflow <agent>`. It writes the record used by later updates.
5. Merge the saved edits with the user.

Projects from v0.3 or earlier have the old harness instead: `.claude/commands/`, `ownership.yml`, `.arch-baseline.json` and similar. List those files, say they are replaced, and remove them only after the user agrees. Then run the normal setup.

In Claude Code the old `ship` skill is replaced by `deliver`, because Claude Code reserves the name `ship` and does not load a project skill that uses it.
