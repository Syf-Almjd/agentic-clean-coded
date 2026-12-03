---
description: Interview the user and write a feature spec
---
You are starting a new feature or project. Read AGENTS.md and docs/hard-rules.md first.

1. Ask the user questions in small rounds, at most 4 per round, using the question tool if available. Cover: goal, users, main flows, platforms (web, mobile), data kept, external side effects (emails, payments), scale, deadline. Skip what is already known from the repo.
2. For anything left unanswered, pick a sensible default and record it under **Assumptions**. Don't ask twice.
3. Write `docs/specs/NNN-<slug>.md` from `docs/specs/_template.md`. NNN is the next free number. Acceptance criteria must be testable.
4. Show the user a 5-line summary and the assumptions. Ask: "Correct? Anything to change?" Apply the changes.
5. Set Status: planned and tell the user to run `/plan`.
$ARGUMENTS
