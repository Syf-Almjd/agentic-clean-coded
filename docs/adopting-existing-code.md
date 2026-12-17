# Adopt in an existing project

For the seven commands in the README, use the [workflow setup guide](setup.md). The alternatives below cover the two guidance files alone and a separate Spec Kit installation.

Run the installer from a separate checkout of this repository. Point it at the project root, even for a monorepo. An empty directory works too.

## Choose a setup

**For a small offline setup**, run these commands with Bash and Node.js available.

```sh
scripts/adopt.sh ../my-project --dry-run
scripts/adopt.sh ../my-project
```

This adds `AGENTS.md` and `.agentic/context.md` where missing. It leaves the project's dependencies, CI, application code and Git history alone. A second run preserves edits to both files, so update old hints by hand.

**For GitHub Spec Kit**, use the following commands instead. You can also add it after the offline setup. Install [Specify v1.5.1](https://github.com/github/spec-kit/releases/tag/v1.5.1) once with [uv](https://github.github.io/spec-kit/install/uv.html) and Python 3.11+. Make sure `specify` is on your PATH. Choose `codex`, `claude` or `copilot`.

```sh
uv tool install specify-cli --from git+https://github.com/github/spec-kit.git@v1.5.1
scripts/adopt.sh ../my-project --integration codex --dry-run
scripts/adopt.sh ../my-project --integration codex
```

The installer stages the official templates and agent skills in a temporary directory, including during preview. Preview leaves the target untouched. An existing `.specify/` keeps its own setup. Use [Spec Kit's upgrade guide](https://github.github.io/spec-kit/upgrade.html) for that installation. Resolve conflicting skill paths or symlinks before retrying.

| Integration | Where to check for installed skills | First feature prompt |
| --- | --- | --- |
| `codex` | `.agents/skills/` | `$speckit-specify` |
| `claude` | `.claude/skills/` | `/speckit-specify` |
| `copilot` | `.github/skills/` | `/speckit-specify` |

## Connect your agent

1. Review the created paths with `git status --short --untracked-files=all` in the project. Check ignored files separately. Keep the preview for rollback.
2. If you already have instructions, or your agent reads a different file such as `CLAUDE.md`, add this line to the instructions it loads.

   > Use .agentic/context.md for project hints. Verify them against the affected package and CI before running checks.

3. Open a fresh agent session in the project. Start with a read-only request.

   > Read .agentic/context.md. For the change I describe, identify the entry point, nearest test and smallest relevant check from CI. List the behavior that must stay compatible. Cite file paths. Make no changes.

4. Correct stale hints and record only stable paths, constraints and verified commands. Keep feature details in the active task. Point agents to that task when resuming.

## Make the first change

With the offline setup, describe one observable outcome and one behavior to preserve. Ask for a short plan, review the proposed checks, then implement and run them. Keep the result and next step in the same conversation.

With Spec Kit, invoke one skill at a time in agent chat. The examples use Codex. For Claude Code and GitHub Copilot's default skills, replace the leading `$` with `/`. See [invocation syntax](https://github.github.io/spec-kit/integrations/cli.html#command-invocation).

| Skill | What to provide or verify |
| --- | --- |
| `$speckit-constitution` | Once per project, capture agreed rules from contribution docs, decisions and CI. Reuse an existing constitution. |
| `$speckit-specify` | Describe the change, acceptance checks and current behavior to preserve. |
| `$speckit-clarify` | Resolve open compatibility questions, if any. |
| `$speckit-plan` | Identify affected paths, existing interfaces and tests. Review scope before coding. |
| `$speckit-tasks`, then `$speckit-analyze` | Check each outcome has a task and a way to verify it. |
| `$speckit-implement`, then `$speckit-converge` | Review the diff and test results. Resolve any remaining tasks and check again. |

For a follow-up, [evolve the existing spec](https://github.github.io/spec-kit/how-to/evolving-specs.html) when it still describes the same feature. Avoid loading unrelated specs or summarizing the whole codebase.

## Undo setup

Use the installer's creation list to remove only files it added and that you have not since edited. Review any manual instruction changes separately. If you committed setup by itself, revert that commit.
