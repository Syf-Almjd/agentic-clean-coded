<img src=".github/assets/banner.svg" alt="agentic-clean-coded — /start → /research → /plan → /build → /review → /ship → /sleep-eval" width="100%">

<p align="center">
  <a href="https://github.com/Syf-Almjd/agentic-clean-coded/generate"><img alt="Use this template" src="https://img.shields.io/badge/Use%20this-template-238636?style=for-the-badge&logo=github"></a>
  <a href="#whos-using-this"><img alt="Number of public projects using this" src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FSyf-Almjd%2Fagentic-clean-coded%2Fusage%2Fusage.json&style=for-the-badge"></a>
</p>

## QUICK START
**Already have a project?** Copy this into your coding agent:

```text
Set this up in my project.
Follow https://raw.githubusercontent.com/Syf-Almjd/agentic-clean-coded/main/docs/setup.md
```

Your agent installs everything and asks what you want to do first. From then on, describe what you want in plain words. The agent asks you questions in a popup, picks the commands and runs them, and checks with you before anything is pushed or deployed. Want to learn the commands? Say **tour**.

Works with Claude Code, GitHub Copilot and Codex. It needs Git, Bash and Node.js. Your code and existing rules stay as they are.

## What you need to know:

### Your commands

You never have to type these. The agent runs them for you. To drive it yourself, type `/start Add CSV export to the orders page` and follow the steps.

| In chat | What happens |
| --- | --- |
| `/start` | Turn an idea into a clear goal with checks that prove it is done. |
| `/research` | Read the relevant code and compare options. |
| `/plan` | Break the change into small steps. |
| `/build` | Write a failing test, then the least code that makes it pass. |
| `/review` | Find mistakes, missing tests and code you can delete. |
| `/ship` | Gather the proof and prepare the change. It is **`/deliver`** in Claude Code, which reserves `/ship`. |
| `/sleep-eval` | Review the last 24 hours and leave a morning report. |

In Codex, use `$` instead of `/`, such as `$start`.

### When you need them

| In chat | What happens |
| --- | --- |
| `/tour` | Learn all of this, one step at a time. |
| `/debug` | Find the real cause of a bug, then fix it. |
| `/prototype` | Build a throwaway version to answer one question. |
| `/check` | Prove it works in a browser, API, data migration or Flutter app. |
| `/architecture` | Make design decisions that are hard to undo. |
| `/triage` | Sort issues into work someone can start. |
| `/handoff` | Save the state so a new session can continue. |
| `/lesson` | Record a mistake so it does not happen again. |
| `/doctor` | Find problems in the setup. |
| `/update-brain` | Update everything. Shows each change and asks first. |
| `/team` | Let cheaper agents do parts of the work while your main agent leads and checks everything. See [team](docs/team.md). |

### Small change or big feature

Small changes stay light: a goal, a test, the code. For a big feature, `/start` offers **Spec mode**, which writes a full [GitHub Spec Kit](https://github.com/github/spec-kit) spec and task list. The commands stay the same and Spec Kit is already included.

### Before bed

Send **`/sleep-eval`** and leave your agent running. In the morning, read the findings in `.agentic/reports/` and approve the fixes you want.

### Add only what you need

All of these are off until you ask. Tell your agent, for example, "add guardrails". If you pick only one, pick that. [Compare the options](docs/options.md).

| Option | What you get |
| --- | --- |
| `--guardrails` | Hooks that stop destructive commands and leaked keys, run your tests before the agent finishes and keep parallel work apart |
| `--design impeccable`, `taste` or `pro-max` | One design steering tool on top of the built-in interface rules |
| `--research graphify` | A map of the codebase for `/research` to query |
| `--diagrams archify` or `diagram-design` | Diagrams for engineering or for publishing |
| `--memory claude-mem`, `--compression headroom`, `--style caveman` | [Tokens and memory](docs/tokens-and-memory.md) tools |
| `--workers opencode` or `codex` | Cheap or free [team](docs/team.md) workers through OpenRouter |

### Who's using this

The badge at the top counts [public projects](https://github.com/search?q=%22Syf-Almjd%2Fagentic-clean-coded%22+path%3A.agentic%2Fworkplace.json&type=code) that commit their setup file, without the maintainer's own. It misses private projects and older setups. Nothing in your project reports back.

Setup leaves one small credit line in `.agentic/context.md`, repeated at the end of `/sleep-eval` reports. Delete it or set up with `--no-credit` to turn off both.

### Built on

[Matt Pocock's skills](https://github.com/mattpocock/skills) for interviews, testing, debugging and review. [Ponytail](https://github.com/DietrichGebert/ponytail) for writing less code. [Spec Kit](https://github.com/github/spec-kit) for specs. Each is bundled with its license and a pinned version. You can [measure the workflow yourself](evals/README.md).

[Setup guide](docs/setup.md) · [Options](docs/options.md) · [Updating](docs/updating.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)
