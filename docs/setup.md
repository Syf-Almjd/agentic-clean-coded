# Set up agentic-clean-coded

When asked to set up this workflow, work in the user's current project. Complete routine steps in one pass. Keep their application, local edits, dependencies, CI and Git history intact.

## Install

1. Identify the project root and the active agent. Read the project's instructions. Use the matching row below. If you cannot identify a supported host, install the two guidance files without a flag and explain the limitation.
2. Use Git, Bash and Node.js (tested on Node 26). Fetch the installer from the official repository if needed. Run this from the target project's root, replacing `codex` with the matching key. Keep the installer source separate from the target. Nothing needs to be installed globally.

   ```sh
   project="$(pwd -P)"
   source_dir="$(mktemp -d)"
   git clone --depth 1 https://github.com/Syf-Almjd/agentic-clean-coded.git "$source_dir" &&
     bash "$source_dir/scripts/adopt.sh" "$project" --workflow codex
   ```

3. Check the exit status. On a conflict, keep the user's version and report the exact path and remedy. Never force an overwrite. Repeating the command skips identical skill files. Existing guidance stays in place. The installer skips its own checkout.
4. Read `AGENTS.md` and `.agentic/context.md`. Check the hints against the project and CI. If the agent's existing instruction file lacks a link, append one line pointing to `.agentic/context.md` where project rules permit. Preserve the rest.

| Agent | Key | Project skills | Example in chat |
| --- | --- | --- | --- |
| Claude Code | `claude` | `.claude/skills/` | `/start Add search` |
| GitHub Copilot | `copilot` | `.github/skills/` | `/start Add search` |
| Codex CLI or IDE | `codex` | `.agents/skills/` | `$start Add search` |

## Give the user a first task

Verify each installed `SKILL.md` and its references. Check the host's skill list if available. Some clients need a fresh session or reserve slash names. When a shortcut is unavailable, ask the agent to read the installed skill by path and follow it.

Return a short list of what changed, one copyable first request grounded in this project, and a menu of the installed skills in the host's syntax. Explain when to use start, research, plan, build, review, ship and sleep-eval. Distinguish files present on disk from commands the host has loaded. If only base guidance is available, give a plain-language first task.

## Overnight review

Run `/sleep-eval` or `$sleep-eval` when you finish work. The agent reviews the last 24 hours across locally available Git refs plus local changes it can see. Keep the session and machine running for a local review. Read the dated report in `.agentic/reports/` in the morning.

To request a recurring run, add `nightly at 02:00` and your time zone. Only report a schedule as active after the host confirms it. A remote checkout cannot see unsaved or unpushed work on your laptop. Setup itself schedules nothing.

## How the skills work

The project bundles [Matt Pocock's skills](https://github.com/mattpocock/skills/tree/0cf239c83ccd814b53e8d526dd7bef0e9a49aca3/skills) with their MIT notices. Start uses grill-me to clarify decisions, build uses TDD, and review uses code-review. The seven project commands work independently of Spec Kit.

For a preview add `--dry-run`. For [guidance alone or the separate Spec Kit option](adopting-existing-code.md), omit `--workflow`. To undo setup, use the creation list and remove only unchanged files it created. Undo any added context link separately.
