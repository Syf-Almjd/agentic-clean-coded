---
description: Answer a project's open questions before planning, then get the user's decision
---
Use when the spec's Track is `research+build`, or when /plan finds an unknown that blocks a decision.
1. Copy research/_template.md to `research/NNN-<topic>/findings.md`. Split the question into 2–5 independent sub-questions.
2. Launch one **researcher** subagent per sub-question, in parallel. Give each its question, budget and the report format.
3. Collect reports into the findings. Where reports conflict, launch a follow-up researcher on the conflict.
4. Write the options table and a recommendation. Show the user. Ask them to choose. Don't decide for them.
5. Record the chosen option in docs/decisions/, link it from the spec, set Status: decided. Then `/plan`.
$ARGUMENTS
