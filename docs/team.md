# Team

Your main agent can lead a team of cheaper agents. It plans the work, writes the tests that decide when a task is done, hands bounded tasks to workers and checks every result itself before anything moves on. You keep talking to the lead only.

Say "set up a team" or run `/team` (`$team` in Codex). The lead asks a few questions and writes `.agentic/team.json`. Delete that file to work without a team again.

| Workers | What you need | Notes |
| --- | --- | --- |
| None | Nothing | The default. The lead does everything. |
| Host | Nothing | The host's own cheaper models, such as Sonnet or Haiku in Claude Code. |
| External, opencode | `npm install -g opencode-ai@1.19.6`, `OPENROUTER_API_KEY` | OpenRouter models, including free ones. Workers can only read and edit files in their own worktree. |
| External, Codex | `npm install -g @openai/codex@0.178.0`, `OPENROUTER_API_KEY` for OpenRouter | Workers run in Codex's sandbox without network access, so they can run tests. OpenAI models or OpenRouter. |

At setup, `--workers opencode` or `--workers codex` records the program and prints its install command. The installer never downloads it.

## How the lead keeps it accurate

- Workers never write or change the tests that judge them, and never push, merge or install anything.
- Each worker gets a short brief and its own git worktree.
- The lead reads every diff and runs the tests itself. A worker's report is a claim, not evidence.
- After three failed rounds, or when a worker hits a rate limit, the lead does the task itself and tells you.
- The lead asks you before any push, merge or deploy.

## Free and cheap models

- Some OpenRouter providers keep or train on prompts, mostly for free models. You can require zero data retention in your OpenRouter privacy settings.
- Free models allow 50 requests a day until your account has bought 10 credits, then 1,000. One feature can use many requests. When a worker hits a limit, the lead does the task itself.
- Your key stays in your shell environment. Never put it in a project file.

## Will it save tokens?

Sometimes. Workers help most on bulky work with clear tests. On small or unclear tasks, checking their work can cost more than doing it, so the lead does those itself. No number is promised here. The [evals](../evals/README.md#measure-a-team) compare a lead alone with a lead and team. Measure it on your own tasks before you believe a number.

To change the lead's model, use your agent's own setting, such as `/model` in Claude Code.
