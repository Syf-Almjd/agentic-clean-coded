---
name: start
description: Turn a feature idea or bug report into a concrete goal and acceptance checks.
---

Read the project instructions and .agentic/context.md. Find the entry point, closest test and existing behavior. If no task was supplied, ask what the user wants to change.

Use Matt Pocock's [grill-me](references/grill-me.md) interview. Its entire implementation delegates to [grilling](references/grilling.md), so read and apply that file directly. Look up facts locally when delegation is unavailable. Focus each round on decisions that affect observable behavior, boundaries or compatibility. Give a recommended answer and a concrete example for each.

Return a short brief with the desired result, what must stay compatible, checks for success and any unresolved decisions. Keep it in the conversation unless the project has a task file. Suggest research for unknowns or plan when ready.
