# Agentic Clean Coded

Bring spec-driven development to a project you already maintain. Keep its language, layout, test runner and CI. The installer adds two short Markdown files by default. Choose an agent to also install [GitHub Spec Kit](https://github.com/github/spec-kit).

## Try it in an existing repository

From the parent of your project, with Bash and Node.js (tested on 26), clone this repository alongside it. Replace `my-project` with your directory name.

```sh
git clone --depth 1 https://github.com/Syf-Almjd/agentic-clean-coded.git
cd agentic-clean-coded
scripts/adopt.sh ../my-project --dry-run
scripts/adopt.sh ../my-project
```

For a new project, create an empty directory first. The same commands work. You can delete the installer checkout afterwards.

| Added when missing | Purpose |
| --- | --- |
| [AGENTS.md](template/AGENTS.md) | Direct the agent to the active task, affected code and nearest test. |
| [.agentic/context.md](template/.agentic/context.md) | Keep detected project hints, verified commands and team constraints in one place. |

**Already have agent instructions?** The installer leaves them intact. Add `Read .agentic/context.md for project hints and verify against local CI.` to the file your agent reads. Rerunning preserves your edits.

## Add GitHub Spec Kit

For the full workflow, install the [official CLI](https://github.com/github/spec-kit/releases/tag/v1.5.1) with uv and choose `codex`, `claude` or `copilot`. This also includes the two files above.

```sh
uv tool install specify-cli --from git+https://github.com/github/spec-kit.git@v1.5.1
scripts/adopt.sh ../my-project --integration codex --dry-run
scripts/adopt.sh ../my-project --integration codex
```

Review the changes in your project and start a fresh agent session. If the project already uses Spec Kit, its installation stays in place. See the [adoption guide](docs/adopting-existing-code.md) for command syntax, conflicts and rollback.

## Start small

Try this in your project with a change you have in mind.

> Read .agentic/context.md. Find the entry point and nearest test for this change. Tell me what must stay compatible and which check would prove it. Cite the paths and wait before editing.

Keep project notes short. Use the active spec for decisions and task progress. Load other files when the change crosses a boundary. This limits repeated context. Actual token use depends on your agent and task.

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [License](LICENSE)
