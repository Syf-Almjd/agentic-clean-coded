# Give your agent a better starting point

**Already have a repository? Copy this into your agent chat from that repository:**

```text
Help me add agentic-clean-coded to this repository. Use a temporary checkout of https://github.com/Syf-Almjd/agentic-clean-coded outside my project. Find this project's root, inspect it without running its code, and run the installer's --dry-run preview there. Show me what it plans to add, then perform the default adoption and review the resulting files. Preserve my existing files and Git history. Do not install project dependencies or enable optional Spec Kit unless I ask. Finish by telling me what changed and the best first task to give you.
```

<p align="center">
  <img src=".github/assets/banner.svg" alt="agentic-clean-coded: the monorepo template where people and AI agents ship together" width="100%">
</p>

<p align="center">
  <a href="https://github.com/Syf-Almjd/agentic-clean-coded/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Syf-Almjd/agentic-clean-coded/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
</p>

**A small, safe starting point for agents in the codebase you already own.** The default installer adds guidance, learns a few project signals, and leaves your application and build setup alone. No new framework. No project dependency install. No project code execution.

[See what gets added](#what-lands-in-your-project) · [Run it yourself](#run-it-yourself) · [Use Spec Kit](#optional-spec-kit)

## One path from “new agent” to useful work

<p align="center">
  <img src=".github/assets/adoption-map.svg" alt="Four stages: preview the changes, add two guidance files, review them, then build with your agent" width="100%">
</p>

| 01 · Preview | 02 · Adopt | 03 · Review | 04 · Build |
| :--- | :--- | :--- | :--- |
| See the planned paths. The target stays untouched. | Add focused agent guidance to the project root. | Check the generated context against your real code and CI. | Give the agent a concrete task and the smallest useful check. |

<details>
<summary><strong>See the flow as text</strong></summary>

Preview the install → add guidance → review project hints → give the agent a task → verify the result.

</details>

## What lands in your project

```text
your-project/
├── AGENTS.md              # how an agent should work here
└── .agentic/
    └── context.md         # project-specific hints to verify
```

The installer checks known markers in the selected directory to suggest context. It treats project content as data. Existing files are preserved, including existing agent instructions; a second run does not overwrite your edits. The optional Spec Kit integration is separate from this two-file default.

<p align="center">
  <img src=".github/assets/agent-handoff.svg" alt="Project signals inform AGENTS.md and .agentic/context.md, which help an agent choose a focused first task" width="100%">
</p>

**Works with an existing project or an empty directory.** You need Bash and Node.js for the default installer. If your agent reads another instruction file, such as `CLAUDE.md`, add a pointer there to `.agentic/context.md` after adoption.

## Run it yourself

From a checkout of this repository, point the installer at the root of your project:

```sh
scripts/adopt.sh ../my-project --dry-run  # inspect the plan; no target changes
scripts/adopt.sh ../my-project            # add the guidance
```

Then, inside your project, inspect the new paths with `git status --short --untracked-files=all`. Review `.agentic/context.md` against the affected package and CI before relying on its hints. The [adoption guide](docs/adopting-existing-code.md) walks through the first agent session, repeated installs, and undoing setup.

> **First useful agent task**
>
> “Read `.agentic/context.md`. For the change I describe, identify the entry point, nearest test, and smallest relevant CI check. List behavior that must stay compatible. Cite file paths before editing.”

## Optional Spec Kit

Want a structured path from feature idea to implementation? The installer can stage the **official GitHub Spec Kit** templates and skills for Codex, Claude Code, or GitHub Copilot. This is opt-in. Install [Specify v1.5.1](https://github.com/github/spec-kit/releases/tag/v1.5.1) with Python 3.11+ and put `specify` on your `PATH` first:

```sh
uv tool install specify-cli --from git+https://github.com/github/spec-kit.git@v1.5.1
scripts/adopt.sh ../my-project --integration codex --dry-run
scripts/adopt.sh ../my-project --integration codex
```

Replace `codex` with `claude` or `copilot` for those agents. An existing `.specify/` remains under its own management. See the [integration guide](docs/adopting-existing-code.md#choose-a-setup) for skill paths and first prompts.

## For agents and maintainers

```mermaid
flowchart LR
    A[Inspect project] --> B[Preview install]
    B --> C[Adopt guidance]
    C --> D[Verify context]
    D --> E[Plan one change]
    E --> F[Run relevant checks]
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
