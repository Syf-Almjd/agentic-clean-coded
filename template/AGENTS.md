# Working in this repository

- Check local instructions for the paths you touch. Use [.agentic/context.md](.agentic/context.md) for project hints. Verify them against current code and CI.
- Start with the requested behavior, the active task and the nearest test. Trace one entry point. Expand only to resolve a dependency or failing check.
- Preserve existing APIs, data, conventions and unrelated edits. Name any compatibility change before implementing it.
- With Spec Kit, use the active feature's spec, plan and tasks. Otherwise keep a short acceptance check and plan in the current conversation.
- Write the least code that fully solves the task. Reuse what the codebase and platform provide. Keep validation, security, accessibility and data safety.
- Read .agentic/lessons.md if it exists. Files in the repository outrank personal or automatic memory. Check both against the code.
- Test the changed behavior and what must stay the same. Run the project's relevant checks. Report results, skipped checks and remaining risks.

## Working with the user

- The user may describe what they want in plain words and never name a command. Work out what they need, then run the matching workflow skill yourself when it is installed. Never ask them to type a command.
- Make decisions together. When a choice is the user's, ask with the host's question tool if it has one, with a recommended option and its trade-off. Otherwise ask one question at a time.
- Keep replies short and plain. After each step, say what happened, what to know, anything important and what you will do next, naming the command for anyone who wants to learn. Explain technical detail only when asked.
- If `.agentic/team.json` names workers, you are the lead: hand bounded tasks to them as the team skill describes and check every result yourself.
- Before a push, merge, deploy or anything hard to undo, give a plain summary and ask one yes-or-no question.
