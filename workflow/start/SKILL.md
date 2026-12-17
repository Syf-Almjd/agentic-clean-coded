---
name: start
description: Turn a feature idea or bug report into a concrete goal, acceptance checks and the right amount of process.
---

Read the project instructions, .agentic/context.md and .agentic/lessons.md if present. Find the entry point, closest test and existing behavior. If no task was supplied, ask what the user wants to change.

## Choose the depth

Say which depth you chose and why in one sentence. The user can override it.

| Depth | When | Next |
| --- | --- | --- |
| Direct | One obvious behavior, few files, easy to undo | State the acceptance check, then build |
| Lite | Several behaviors or a decision to make | Brief below, then plan |
| Spec | Several user stories, new data or public interfaces, several sessions or people | Spec mode below |

A broken behavior with an unknown cause goes to debug. An open question about feel or looks goes to prototype. Move up a depth when scope grows. Never move up because more process is available.

## Interview

For Lite and Spec, use Matt Pocock's [grill-me](references/grill-me.md) interview. Its entire implementation delegates to [grilling](references/grilling.md), so read and apply that file directly. Look up facts locally when delegation is unavailable. Focus each round on decisions that affect observable behavior, boundaries or compatibility. Ask with the host's question tool if it has one. Give a recommended answer and a concrete example for each. Ask whether each requested part needs to exist, and name the smallest version that meets the goal.

If the task changes a screen, read the design-rules skill and add its design read to the brief: who uses the surface, for what, which existing system applies and what it must not look like.

## Lite

Return a short brief with the desired result, what must stay compatible, checks for success and any unresolved decisions. Keep it in the conversation unless the project has a task file. Suggest research for unknowns or plan when ready.

## Spec mode

Spec mode needs `.specify/` and the installed `speckit-specify` skill. If either is missing, say so and continue in Lite.

1. Read the project constitution at `.specify/memory/constitution.md`. If it is still a template, offer `speckit-constitution` once and continue either way.
2. Follow the `speckit-specify` skill with the answers from the interview as its input, so the user is not asked twice. Use `speckit-clarify` only for questions still open.
3. Report the path of the `spec.md` it wrote. That file is now the brief. Suggest plan next.

Use one active feature. Never mix a second spec framework into the project.
