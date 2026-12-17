# Working in this repository

- Check local instructions for the paths you touch. Use [.agentic/context.md](.agentic/context.md) for project hints. Verify them against current code and CI.
- Start with the requested behavior, the active task and the nearest test. Trace one entry point. Expand only to resolve a dependency or failing check.
- Preserve existing APIs, data, conventions and unrelated edits. Name any compatibility change before implementing it.
- With Spec Kit, use the active feature's spec, plan and tasks. Otherwise keep a short acceptance check and plan in the current conversation.
- Write the least code that fully solves the task. Reuse what the codebase and platform provide. Keep validation, security, accessibility and data safety.
- Read .agentic/lessons.md if it exists. Files in the repository outrank personal or automatic memory. Check both against the code.
- Test the changed behavior and what must stay the same. Run the project's relevant checks. Report results, skipped checks and remaining risks.

## Replies

- Keep replies short and simple. End with a summary, what to know, anything important and the command to use next, such as `/plan` or `/build`, when workflow commands are installed.
- Make decisions together. In planning, or whenever a choice is the user's, ask with the host's question tool if it has one, with a recommended option and its trade-off. Otherwise ask one question at a time in the reply.
