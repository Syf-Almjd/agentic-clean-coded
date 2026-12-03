---
description: Interview the user and write a feature spec
---
You are starting a new project or feature. Read AGENTS.md and docs/hard-rules.md first.

1. **Track.** Ask first: "Build only, or research then build?" Research when there are real unknowns (approach, vendor, feasibility, performance). Recommend one based on what the user said.
2. **Interview.** Ask in small rounds, at most 4 questions each, using the question tool if available. Cover: goal, users, main flows, platforms, data kept, side effects (emails, payments), scale, deadline. Skip what the repo already answers.
3. **Stack.** Run `make freshness` and look up current versions live (registries, release pages, official docs). Propose a stack per layer from docs/stack-guide.md, on current versions, with your recommendation and a one-line reason each. The user confirms or changes it. Never change stack silently. Each change from the template defaults goes in the spec and later becomes a decision record.
4. For anything left unanswered, pick a sensible default and record it under **Assumptions**. Don't ask twice.
5. Write `docs/specs/NNN-<slug>.md` from docs/specs/_template.md. NNN is the next free number. Acceptance criteria must be testable.
6. Show the user a 5-line summary, the track, the stack and the assumptions. Ask: "Correct? Anything to change?" Apply the changes.
7. Set Status: planned. Next step: `/research` if the track is research+build, otherwise `/plan`.
$ARGUMENTS
