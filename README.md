<p align="center">
  <img src=".github/assets/banner.svg" alt="agentic-clean-coded: the monorepo template where people and AI agents ship together" width="100%">
</p>

<p align="center">
  <a href="https://github.com/Syf-Almjd/agentic-clean-coded/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Syf-Almjd/agentic-clean-coded/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
</p>

# Agent guidance for an existing project

`agentic-clean-coded` adds a small set of agent instructions to a project you already have. The offline installer needs Bash and Node.js. It adds `AGENTS.md` and `.agentic/context.md` without running the project's code, installing dependencies or changing its build setup. An empty directory works too.

## Quick start

From a checkout of this repository, point the installer at the root of your project:

```sh
scripts/adopt.sh ../my-project --dry-run
scripts/adopt.sh ../my-project
```

Preview shows the planned files and leaves the target untouched. Review the created paths with `git status --short --untracked-files=all` in the project. Repeating the install preserves edits to existing guidance files.

If your agent reads a file other than `AGENTS.md`, add a pointer to `.agentic/context.md` in that file. Then start a fresh agent session and ask it to identify the relevant entry point, nearby tests and smallest useful CI check before it changes code. See [the adoption guide](docs/adopting-existing-code.md) for a first task and rollback steps.

## Optional Spec Kit integration

The installer can stage the official GitHub Spec Kit templates and skills for Codex, Claude Code or GitHub Copilot. Install [Specify v1.5.1](https://github.com/github/spec-kit/releases/tag/v1.5.1) first and put `specify` on your PATH. For example, with `uv` and Python 3.11+:

```sh
uv tool install specify-cli --from git+https://github.com/github/spec-kit.git@v1.5.1
scripts/adopt.sh ../my-project --integration codex --dry-run
scripts/adopt.sh ../my-project --integration codex
```

Replace `codex` with `claude` or `copilot` as needed. An existing `.specify/` remains under its own management. The [adoption guide](docs/adopting-existing-code.md) explains the installed skill paths and first prompts.

## How adoption works

```mermaid
flowchart LR
    A[Preview] --> B[Adopt guidance]
    B --> C[Review files and context]
    C --> D[Plan a change]
    D --> E[Build and check]
```

The installer reads only known project markers to suggest checks. It treats project content as data, rejects unsafe paths and keeps existing files. The base payload contains only the two reviewed guidance files. Optional Spec Kit output is staged separately. Maintainer rules are in [hard rules](docs/hard-rules.md) and [architecture](docs/architecture.md).

## For maintainers

| Command | Purpose |
| --- | --- |
| `make check` | Tests, documentation links and payload checks |
| `make integration` | Real Specify CLI integration tests; requires `specify` on PATH |
| `make freshness` | Compare pinned tools and Actions with upstream releases |
| `make eval` | Local checks plus strict freshness checks |

See [local development](docs/development.md), [contributing](CONTRIBUTING.md) and [security reporting](SECURITY.md). The repository's [agent instructions](AGENTS.md) apply to maintenance work, not to projects that adopt the guidance.

## License

[MIT](LICENSE)
