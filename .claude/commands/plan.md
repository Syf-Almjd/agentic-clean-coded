---
description: Turn an approved spec into a task plan the user confirms
---
Use the orchestrator agent's rules (.claude/agents/orchestrator.md).
1. Read the spec ($ARGUMENTS, or the newest planned spec).
2. Split into tasks, one lane each (lanes are in ownership.yml). Contract changes come first as their own task.
3. For each task: lane, dependencies, budget (hours and tokens), expected PR type from docs/pr-types.md.
4. Stop at real decisions such as a new service, a new dependency or a one-way action. Ask the user each one with options and your recommendation.
5. Fill the spec's Plan table. Show it. Ask the user to confirm. Only then set Status: approved.
