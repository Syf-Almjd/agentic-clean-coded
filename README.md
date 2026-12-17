<img src=".github/assets/banner.svg" alt="agentic-clean-coded — /start → /research → /plan → /build → /review → /ship → /sleep-eval" width="100%">

<p align="center">
  <a href="https://github.com/Syf-Almjd/agentic-clean-coded/generate"><img alt="Use this template" src="https://img.shields.io/badge/Use%20this-template-238636?style=for-the-badge&logo=github"></a>
</p>

## QUICK START
**Already have a project?** Copy this into your coding agent:

```text
Set this up in my project, explain the commands and give me a first example.
Follow https://raw.githubusercontent.com/Syf-Almjd/agentic-clean-coded/main/docs/setup.md
```

## What you need to know:

### Your commands

| In chat | What happens |
| --- | --- |
| `/start` | Turn an idea into a goal and clear acceptance checks. |
| `/research` | Trace the relevant code and compare options. |
| `/plan` | Break the change into small, testable steps. |
| `/build` | Write a failing test and make it pass, one behavior at a time. |
| `/review` | Find regressions and missing tests in the diff. |
| `/ship` | Check the change and prepare it for delivery. |
| `/sleep-eval` | Review the last 24 hours of work and leave a morning report. |

In Codex CLI and IDE, use `$` instead of `/`. Try **`$start Add CSV export to the orders page`**.

### Before bed

Send **`/sleep-eval`** and leave your agent running. It checks recent commits and local edits, runs relevant tests and writes findings to `.agentic/reports/`. For a recurring review, try `/sleep-eval nightly at 02:00` on an agent with scheduling.

The workflow uses Matt Pocock’s skills for interviews, test-driven development and code review. [GitHub Spec Kit](docs/adopting-existing-code.md) is a separate, optional setup.

[Setup guide](docs/setup.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)
