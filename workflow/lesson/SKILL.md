---
name: lesson
description: Record a project lesson so the same mistake is not repeated, or turn a repeated one into a rule.
---

A lesson is something that went wrong here, is likely to happen again and is not already caught by a test, lint rule or existing doc. Otherwise say why it does not qualify and stop.

1. Find the project's own lessons file from its instructions. Otherwise use `.agentic/lessons.md` and create it when the first lesson is accepted.
2. Look for a lesson with the same cause. If found, raise its count instead of adding a line.
3. Show the exact line and get agreement before writing. An explicit request with the lesson's text counts as agreement.

   `- YYYY-MM-DD [area] what went wrong → what to do instead (seen: 1)`

4. At `seen: 3`, propose something that enforces it: a test, a lint rule, a guardrail or a project rule. Remove the lesson once that lands.

Keep one line per lesson, with the cause rather than the story. Leave out secrets, personal data and blame. Remove lessons that are no longer true. Keep the file under 80 lines.

Repository memory is the shared truth: instructions, `.agentic/context.md`, lessons, decision records and handoffs. Personal memory tools such as claude-mem only help recall. When the two disagree, check the code and follow the repository. Something recalled becomes a lesson only through these steps.
