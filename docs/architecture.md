# Installer architecture

The Bash entry point delegates to Node built-ins. `scripts/adopt.mjs` handles arguments and `scripts/lib/` holds planning, the manifest and updates. Keep argument handling, detection, planning and writes easy to audit. Inspect known markers in the selected directory only. Treat project input as data.

| Folder | Installed as | When |
| --- | --- | --- |
| `template/` | `AGENTS.md`, `.agentic/context.md` | Always |
| `workflow/` | The agent's project skills folder | `--workflow`. `workflow/caveman` only with `--style caveman` |
| `speckit/` | `.specify/` and the `speckit-*` skills | `--workflow` or `--integration` |
| `guardrails/` | `.agentic/guardrails/` and the agent's hook file | `--guardrails` |
| `tools/catalog.json` | Not installed. Choices go in the manifest | `--design`, `--research`, `--diagrams`, `--memory`, `--compression` |

Generated hints belong in the context file. Keep both template files short enough to review together. Never ship this repository's own instructions.

**Skills.** Each folder in `workflow/` with a `SKILL.md` is one command. Keep skills short and put detail in `references/`, because every description takes space in each session. Keep each reference and its license together. Choose names the host does not reserve. Claude Code never loads a project skill named `ship`, so it installs there as `deliver`.

**Spec Kit.** `speckit/` is the unmodified output of the official Specify CLI for each agent, so installation needs no Python, CLI or network. Its folders have neutral names so agents working on this repository do not load the bundled skills. `make speckit` regenerates it and `make integration` compares it with fresh CLI output. A project's existing `.specify/` keeps its own setup.

**Manifest.** `.agentic/workplace.json` records the version, options and hash of each installed file. `--update` compares three states: the recorded hash, the project's copy and the new version. Only unedited files change. Setup and update share the same planning, validation and rollback path, and a preview uses it too.

**Upstream sources.** `tools/sources.json` pins every bundled third-party file. `make vendor` refreshes them.

Validate destinations before writing. Prefer plain code and short functions. Keep source files within 300 lines. Add abstractions only for repeated behavior.
