---
description: Full unattended evaluation of the whole system
---
Run `make eval` and wait for it. It runs, in order: doctor, build, unit, integration, contract, stack up, e2e and visual, chaos, mutation, stack down.
Then read `reports/eval-<date>.md` and add a **Summary** at the top: what failed, likely cause (use request IDs and traces), and which lane owns it.
Do not fix anything. For each failure, create a claim-ready task line in the report. If running unattended, open a GitHub issue per failure labelled `sleep-eval`.
