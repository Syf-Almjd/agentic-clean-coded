---
name: plan
description: Break an agreed change into small tasks with acceptance checks.
---

Settle open decisions with the user before planning. Ask with the host's question tool if it has one, giving a recommended option for each.

Start from the current brief, active `spec.md` or user request. Verify the affected entry points, project rules and checks in code and CI.

Order tasks by dependency. Each task should deliver one observable behavior across the layers it needs and fit in one fresh context. Identify the relevant files, a public behavior to test, how to check it, and any behavior that must stay compatible. Include failure cases and rollback for changes to data or interfaces. Cut tasks nobody asked for.

Mark tasks that can run in parallel because they share no files. Give each task a context budget: the few files and decisions its builder must read.

If the change adds or moves module boundaries, use the architecture skill for that decision. If Archify is installed, draw the proposed architecture from source evidence, keep its JSON beside the spec or docs and treat the HTML as generated output.

**Lite:** keep the plan in the current conversation or existing project task system. If the work will outlast this session, save it with handoff.

**Spec mode** (an active `spec.md` exists): follow `speckit-plan`, then `speckit-tasks`, then `speckit-analyze`. Apply the rules above to the resulting `tasks.md` and fix gaps that analyze reports. `tasks.md` is the only task list. Do not keep a second one in the conversation.

Show which acceptance check each task covers. Flag missing decisions. End with the smallest task ready to build.
