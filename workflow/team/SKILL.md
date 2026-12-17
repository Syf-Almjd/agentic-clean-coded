---
name: team
description: Show, set up or change the team of cheaper worker agents that this session leads. Also for "use cheaper models", "save tokens" or "add a team".
---

This session is the lead. Workers do bounded tasks. The lead decides what done means and checks every result itself. Read [the lead's loop](references/lead.md) before handing out work.

## Show

Read `.agentic/team.json`. If it is missing, say there is no team and the lead does all the work. Otherwise give the worker type, model and limits in two lines, and say how to change them.

## Set up or change

Ask with the host's question tool if it has one, one decision at a time, each with a recommended option:

1. **Workers.** `host`: the host's own cheaper models, such as Sonnet or Haiku in Claude Code. Recommended, because it needs nothing new. `external`: OpenRouter, free or cheap models through a worker program, set up below. `none`: the lead works alone.
2. **Model.** For `host`, offer the cheaper models this host lets a subagent use. If the host cannot pick a model for a subagent, say so: workers then cost as much as the lead and only save context. For `external`, see below.

Then write `.agentic/team.json` and show it:

```json
{
  "workers": "host",
  "model": "haiku",
  "timeoutMinutes": 15,
  "maxRounds": 3
}
```

`workers` is `host`, `external` or `none`. `maxRounds` is how often the lead sends one task back before doing it itself. Never put API keys or tokens in this file.

## External workers

Workers run through a worker program: `opencode` or `codex`. The installer records the choice with `--workers opencode` or `--workers codex` and prints the pinned install command. Show the command and install it only after the user agrees.

1. **Program.** Recommend `opencode`: OpenRouter is built in and workers can only read and edit files. `codex` runs commands in a sandbox without network access, so workers can run tests.
2. **Key.** OpenRouter needs `OPENROUTER_API_KEY` in the environment that starts the agent. Tell the user how to set it in their shell profile and to restart the session. Never ask for the key in chat and never write it to a file.
3. **Model.** Ask for a model from [openrouter.ai/models](https://openrouter.ai/models). With opencode, list them with `opencode models openrouter` and write `openrouter/<slug>`. With codex, write the slug alone and add `"profile": "agentic-openrouter"`.
4. **Codex profile.** Only for codex with OpenRouter, and only after the user agrees, create `$CODEX_HOME/agentic-openrouter.config.toml` (default `~/.codex/`), if it does not exist yet:

   ```toml
   model_provider = "openrouter"

   [model_providers.openrouter]
   name = "OpenRouter"
   base_url = "https://openrouter.ai/api/v1"
   env_key = "OPENROUTER_API_KEY"
   ```

5. **Know first.** Some OpenRouter providers keep or train on prompts, mostly for free models. Point to the privacy settings at openrouter.ai, where zero data retention can be required. Free models allow 50 requests a day until the account has bought 10 credits, then 1,000. One feature can use many.

```json
{
  "workers": "external",
  "cli": "opencode",
  "model": "openrouter/<slug>",
  "timeoutMinutes": 15,
  "maxRounds": 3
}
```

Try one tiny task with the [worker script](scripts/worker.mjs) before relying on the team.

## The lead model

The lead is this session. To change it, use the host's own model setting, such as `/model` in Claude Code. Recommend a strong model for the lead, because it checks everyone's work.

## Know first

- Workers save the lead's tokens on bulky work with clear tests. On small or unclear tasks, checking their work can cost more than doing it. The lead decides per task.
- No saving is promised. Measure it with the evals in the template repository before quoting a number.
