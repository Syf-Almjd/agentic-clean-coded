<p align="center">
  <img src=".github/assets/banner.svg" alt="agentic-clean-coded — /start → /research → /plan → /build → /review → /ship → /sleep-eval" width="100%">
</p>

# Get started with one prompt

Open your project and paste this into your agent’s chat. The banner shows the original workflow. Your agent will give you the [commands available in your setup](#your-commands-after-setup).

```text
Adopt https://github.com/Syf-Almjd/agentic-clean-coded in this repository and get me ready to use it now.

1. Find this project's root and use the installer from the linked repository to adopt this project. If I am using Codex, Claude Code, or GitHub Copilot, install the official Specify CLI v1.5.1 if needed and run scripts/adopt.sh with --integration codex, claude, or copilot as appropriate. For any other agent, install the base guidance. Complete routine setup without stopping for a preview or confirmation.
2. Preserve my existing code, instructions, dependencies, CI, and Git history. Preserve an existing Spec Kit installation. Connect .agentic/context.md to the instructions this agent actually reads, review its hints against my project, and verify the installed files and skills. If a real conflict blocks setup, tell me the exact blocker and smallest fix.

3. Give me a short, practical guide: what you installed, the exact commands or skills available in this agent, what each one does, and the first command with an example prompt I can use to start a feature. Only list commands that are actually installed; use this agent's real invocation syntax.
```

<p align="center">
  <a href="https://github.com/Syf-Almjd/agentic-clean-coded/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Syf-Almjd/agentic-clean-coded/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
</p>

**A small, safe starting point for agents in the codebase you already own.** The installer adds guidance, learns a few project signals, and leaves your application and build setup alone. The prompt above also opts into the official Spec Kit skills so you can start a feature immediately. No new application framework or project dependency install.

[See what gets added](#what-lands-in-your-project) · [See the commands](#your-commands-after-setup) · [Run it yourself](#run-it-yourself)

## From this prompt to useful work

<p align="center">
  <img src=".github/assets/adoption-map.svg" alt="Four stages: ask your agent, adopt guidance and supported skills, learn the commands, then build" width="100%">
</p>

| 01 · Ask | 02 · Adopt | 03 · Learn | 04 · Build |
| :--- | :--- | :--- | :--- |
| Send the prompt from inside your repository. | Let the agent add guidance, supported skills, and connect your instructions. | Get a short menu of the installed commands. | Describe a feature and start with the right command. |

<details>
<summary><strong>See the flow as text</strong></summary>

Send the prompt → agent adopts and connects guidance → agent explains the installed commands → describe a feature and start.

</details>

## What lands in your project

```text
your-project/
├── AGENTS.md              # how an agent should work here
└── .agentic/
    └── context.md         # project-specific hints to verify
```

The installer checks known markers in the selected directory to suggest context. It treats project content as data. Existing files are preserved, including existing agent instructions; a second run does not overwrite your edits. For supported agents, the prompt also adds official Spec Kit templates and skills under `.specify/` and the agent's skill directory.

<p align="center">
  <img src=".github/assets/agent-handoff.svg" alt="Project signals inform AGENTS.md and .agentic/context.md, which help an agent choose a focused first task" width="100%">
</p>

**Works with an existing project or an empty directory.** You need Bash and Node.js for the default installer. If your agent reads another instruction file, such as `CLAUDE.md`, add a pointer there to `.agentic/context.md` after adoption.

## Run it yourself

From a checkout of this repository, point the installer at the root of your project:

```sh
scripts/adopt.sh ../my-project            # add the guidance now
```

Add `--dry-run` if you want to inspect the plan before installing. Then, inside your project, inspect the new paths with `git status --short --untracked-files=all`. Review `.agentic/context.md` against the affected package and CI before relying on its hints. The [adoption guide](docs/adopting-existing-code.md) walks through the first agent session, repeated installs, and undoing setup.

> **First useful agent task**
>
> “Read `.agentic/context.md`. For the change I describe, identify the entry point, nearest test, and smallest relevant CI check. List behavior that must stay compatible. Cite file paths before editing.”

## Your commands after setup

The prompt at the top requests the official Spec Kit integration for supported agents. When those skills are installed, use **`$speckit-...` in Codex** and **`/speckit-...` in Claude Code or GitHub Copilot**. An existing Spec Kit installation may already have a different command set; other agents get the base guidance. Your agent will report what it actually finds.

| Command or skill | What it helps you do |
| :--- | :--- |
| `speckit-constitution` | Capture project rules once from your existing docs and CI. |
| `speckit-specify` | Turn a feature idea into a clear spec. **Start here for a new feature.** |
| `speckit-clarify` | Resolve open questions in that spec. |
| `speckit-plan` | Plan the change against the real codebase. |
| `speckit-tasks` | Break the plan into concrete tasks. |
| `speckit-analyze` | Check the spec, plan, and tasks for gaps. |
| `speckit-implement` | Build and test the planned change. |
| `speckit-converge` | Review the result against the spec and finish remaining work. |

For example, after the skill is installed in Codex: **`$speckit-specify Add a way for users to export their account data; keep existing account behavior unchanged.`** In Claude Code or Copilot, use `/speckit-specify` instead. These are Spec Kit skills, not a `/start` command.

## Optional Spec Kit for manual setup

Want to set this up manually? The prompt above already opts in, but manual adoption can use just the two guidance files or stage the **official GitHub Spec Kit** templates and skills for Codex, Claude Code, or GitHub Copilot. For Spec Kit, install [Specify v1.5.1](https://github.com/github/spec-kit/releases/tag/v1.5.1) with Python 3.11+ and put `specify` on your `PATH` first:

```sh
uv tool install specify-cli --from git+https://github.com/github/spec-kit.git@v1.5.1
scripts/adopt.sh ../my-project --integration codex
```

Replace `codex` with `claude` or `copilot` for those agents. An existing `.specify/` remains under its own management. See the [integration guide](docs/adopting-existing-code.md#choose-a-setup) for skill paths and first prompts.

## For agents and maintainers

```mermaid
flowchart LR
    A[Ask your agent] --> B[Adopt guidance and supported skills]
    B --> C[Learn the installed commands]
    C --> D[Build a feature]
```

| If you need… | Read or run… |
| :--- | :--- |
| Adoption behavior and first prompts | [Adopting existing code](docs/adopting-existing-code.md) |
| The installer's boundaries | [Hard rules](docs/hard-rules.md) and [architecture](docs/architecture.md) |
| Local development | [Development guide](docs/development.md) |
| Repository checks | `make check`, `make freshness` |
| Real Spec Kit integration tests | `make integration` with `specify` on `PATH` |
| Contributing or reporting a security issue | [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) |

This repository's [maintainer instructions](AGENTS.md) govern work **on the installer**. The guidance added to your project comes only from the two reviewed files in `template/`.

[MIT licensed](LICENSE).
