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

   Offer [options](options.md) only when the user's project shows a need, and explain each in one line. Guardrails are the most useful first choice. Add the flags the user accepts to the same command. The installer prints `NEXT` lines for third-party tools. Show the command, what it downloads and its note, and run it only after the user agrees. Follow each `MERGE` line: add the hooks to the existing hook file without changing other settings, or add the section in `.agentic/agents-to-merge.md` to the end of the project's `AGENTS.md`, replacing an older section with the same heading. Then delete the snippet. Follow a `NOTE claude` line by adding `@AGENTS.md` as the first line of `CLAUDE.md`, so Claude Code loads it.

   Add `--no-credit` if the user wants no credit line. Do not ask about it.

3. Check the exit status. On a conflict, keep the user's version and report the exact path and remedy. Never force an overwrite. Repeating the command skips identical skill files. A project that already has `.specify/` keeps its own Spec Kit. Existing guidance stays in place. The installer skips its own checkout.
4. Run the installed doctor script, then read `AGENTS.md` and `.agentic/context.md`. Check the hints against the project and CI. If the agent's existing instruction file lacks a link, append one line pointing to `.agentic/context.md` where project rules permit. Preserve the rest.

| Agent | Key | Project skills | Example in chat |
| --- | --- | --- | --- |
| Claude Code | `claude` | `.claude/skills/` | `/start Add search` |
| GitHub Copilot | `copilot` | `.github/skills/` | `/start Add search` |
| Codex CLI or IDE | `codex` | `.agents/skills/` | `$start Add search` |

## Teach the user

Verify each installed `SKILL.md` and its references, including the `speckit-*` skills and `.specify/`. Check the host's skill list if available. Files on disk are not proof that the host loaded them. Some clients need a fresh session or reserve slash names. Until a command loads, read the installed skill by path and follow it.

Tell the user in a few lines what was added and whether they need a new session. Say that from now on they can just describe what they want in plain words, and the agent picks and runs the commands. Then ask, with the host's question tool if it has one, what they want to do first, offering a learning tour (the installed `tour` skill, `/tour` or `$tour` in Codex) and a team of cheaper workers to save tokens (the `team` skill) as choices. Do not paste the whole command list.

If only base guidance is available, give one plain-language first task instead.

## Overnight review

Run `/sleep-eval` or `$sleep-eval` when you finish work. The agent reviews the last 24 hours across locally available Git refs plus local changes it can see. Keep the session and machine running for a local review. Read the dated report in `.agentic/reports/` in the morning.

To request a recurring run, add `nightly at 02:00` and your time zone. Only report a schedule as active after the host confirms it. A remote checkout cannot see unsaved or unpushed work on your laptop. Setup itself schedules nothing.

## How the skills work

The project bundles [Matt Pocock's skills](https://github.com/mattpocock/skills/tree/61703f8f71d668e40369940cc95e0d758d02e67b/skills) with their MIT notices. Start uses grill-me to clarify decisions, build uses TDD, review uses code-review, and debug, prototype, triage, handoff and architecture wrap the matching skills. Build, review and sleep-eval also use [Ponytail](https://github.com/DietrichGebert/ponytail) to keep code small and list shortcuts. Each folder names its source and version.

The same command installs [GitHub Spec Kit](https://github.com/github/spec-kit) v1.5.1 from a [bundled copy](../speckit/UPSTREAM.md) of its official output, with its MIT notice. It needs no Specify CLI or Python. Start, plan, build and review use it in Spec mode. They also work without it. You can call [Spec Kit's commands](adopting-existing-code.md#make-the-first-change) yourself at any time.

`.agentic/workplace.json` records what was installed so `/update-brain` can [update it safely](updating.md).

For a preview add `--dry-run`. For guidance alone or Spec Kit without the workflow skills, see the [other setups](adopting-existing-code.md). To undo setup, use the creation list and remove only unchanged files it created. Undo any added context link separately.
