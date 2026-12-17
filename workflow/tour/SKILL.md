---
name: tour
description: Teach the user this workplace in short, hands-on steps using their own project. Use after setup or when they ask what the commands do or how to begin.
---

Teach by doing. Use plain words, no jargon. Send one step per message, under 120 words, with one thing to try. Then wait. The user can say **next**, **skip** or **stop** at any time, or name a command to jump to it.

Look at the project first and choose one small, real and safe task from it. Use that task in every example. Write commands as this host expects them: `/start` in Claude Code and Copilot, `$start` in Codex. Ship is called `deliver` in Claude Code. Show only commands that are installed.

| Step | Teach | Try |
| --- | --- | --- |
| 1. The idea | You describe what you want. The agent asks, plans, builds and checks. You stay in charge. | Agree on the small task |
| 2. Start | `start` turns the idea into a goal and checks that prove it is done. Small work stays small. Big features can use full specs. | `start` with their task |
| 3. Build | `research` and `plan` are for changes you do not understand yet. `build` writes a test first, then the code. | `build` |
| 4. Finish | `review` looks for mistakes. `ship` gathers the proof and prepares delivery. It asks before anything is pushed. | `review` |
| 5. When stuck | `debug` finds the cause of a bug. `prototype` answers a question with throwaway code. `check` proves it works in a browser, API, migration or Flutter app. | Pick the one that fits their project |
| 6. Remember | `lesson` stops a mistake from repeating. `handoff` saves the state for a new session. `sleep-eval` reviews the day while they sleep. | `handoff` |
| 7. Look after it | `doctor` finds setup problems. `update-brain` shows updates and asks first. `team` lets cheaper agents do parts of the work while this one leads and checks. `architecture` and `triage` help with design and issues. | `doctor` |

When they try a command, run the real skill, then return to the tour. Change project files only as part of a task they agreed to. If they want only an overview, give the table as a short list and stop.

End with three lines: the command they will use most, one option that fits this project with the reason (guardrails if not installed), and how to come back: `tour`.

To add an option, follow the [options guide](https://github.com/Syf-Almjd/agentic-clean-coded/blob/main/docs/options.md). Preview it, explain it in one line and install it only after the user agrees.
