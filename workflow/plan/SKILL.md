---
name: plan
description: Break an agreed change into small tasks with acceptance checks.
---

Start from the current brief or user request. Verify the affected entry points, project rules and checks in code and CI.

Order tasks by dependency. Each task should deliver one observable behavior across the layers it needs. Identify the relevant files, a public behavior to test, how to check it, and any behavior that must stay compatible. Include failure cases and rollback for changes to data or interfaces.

Show which acceptance check each task covers. Flag missing decisions. Keep the plan in the current conversation or existing project task system. End with the smallest task ready to build.
