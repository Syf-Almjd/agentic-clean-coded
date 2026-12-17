---
name: team
description: Show, set up or change the team of cheaper worker agents that this session leads. Also for "use cheaper models", "save tokens" or "add a team".
---

This session is the lead. Workers do bounded tasks. The lead decides what done means and checks every result itself. Read [the lead's loop](references/lead.md) before handing out work.

## Show

Read `.agentic/team.json`. If it is missing, say there is no team and the lead does all the work. Otherwise give the worker type, model and limits in two lines, and say how to change them.

## Set up or change

Ask with the host's question tool if it has one, one decision at a time, each with a recommended option:

1. **Workers.** `host`: the host's own cheaper models, such as Sonnet or Haiku in Claude Code. Recommended, because it needs nothing new. `none`: the lead works alone.
2. **Model.** Offer the cheaper models this host lets a subagent use. If the host cannot pick a model for a subagent, say so: workers then cost as much as the lead and only save context.

Then write `.agentic/team.json` and show it:

```json
{
  "workers": "host",
  "model": "haiku",
  "timeoutMinutes": 15,
  "maxRounds": 3
}
```

`workers` is `host` or `none`. `maxRounds` is how often the lead sends one task back before doing it itself. Never put API keys or tokens in this file.

## The lead model

The lead is this session. To change it, use the host's own model setting, such as `/model` in Claude Code. Recommend a strong model for the lead, because it checks everyone's work.

## Know first

- Workers save the lead's tokens on bulky work with clear tests. On small or unclear tasks, checking their work can cost more than doing it. The lead decides per task.
- No saving is promised. Measure it with the evals in the template repository before quoting a number.
