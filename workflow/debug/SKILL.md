---
name: debug
description: Find the cause of a bug, failing test or slowdown from evidence, then fix it with a regression test.
---

Read .agentic/context.md, relevant lines of .agentic/lessons.md and the report of what went wrong. Then read and follow [Matt Pocock's bug diagnosis](references/diagnosing-bugs.md) phase by phase. Its core rule: get one command that shows the bug before forming a theory.

Project defaults:

- If a human has to drive a step, adapt its [loop script](references/scripts/hitl-loop.template.sh).
- Check what changed recently (`git log`, dependencies, configuration, data) before blaming old code.
- Test one hypothesis at a time. After three fixes that did not work, stop. Say what each ruled out and question the design with the user before trying a fourth.
- Fix the cause in shared code, not one caller's symptom. Search every caller first.
- Do not add production logging, change live data or touch external services without approval.

Finish when the original failing command passes, a regression test fails without the fix and passes with it, and temporary logging is gone. Report the cause in one sentence, the evidence and any similar code at risk. Offer lesson if the same mistake could happen again.
