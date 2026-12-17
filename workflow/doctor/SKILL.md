---
name: doctor
description: Check the agent setup for stale context, missing or conflicting skills, unfinished guardrails and competing tools.
---

This checks the project's agent setup. In Claude Code, `/checkup` still runs the built-in check of the installation itself.

1. From the project root, run the [doctor script](scripts/doctor.mjs) with Node: `node <this skill's folder>/scripts/doctor.mjs .` It is offline and read-only. If Node is missing, do its checks by hand and say so.
2. Compare the skills on disk with the ones this session can actually call. A file on disk is not proof that the host loaded it.
3. Read `.agentic/context.md` against the code and CI. Flag wrong commands, moved paths and statements that only repeat the code.
4. Check that each project instruction file the host loads links to the context and that they do not contradict each other.
5. If the user wants a version check, hand over to update-brain. Doctor itself does not use the network.

Explain each warning in one line: what it affects and the fix. Put things that stop the workflow from working first. With more than one design layer, ask which one to keep, because their rules conflict. Fix nothing until the user picks. Then apply only those fixes and run the script again.
