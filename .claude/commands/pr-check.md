---
description: After opening a PR, review it and keep fixing until every CI check is green
---
A PR is not done when it is opened. It is done when it is reviewed and every check is green.
1. **Review on GitHub.** `gh pr diff $ARGUMENTS`. Launch the **reviewer** on the PR diff. Check the PR has exactly one risk label and a filled template.
2. **Watch CI.** Run `scripts/pr-watch.sh $ARGUMENTS`. It waits for every check (with a time limit) and prints the failing logs.
3. **On failure:** check the PR is still open first (`gh pr view --json state`). If it was merged meanwhile, put new commits on a fresh branch from the base. Then find the root cause in the logs. Reproduce it locally when you can. Fix it on the same branch, owned by the lane that broke it, then push and go back to step 2.
   - Never skip, disable, or weaken a check, test or hook to get green. Never add `continue-on-error` to hide a failure.
   - A flaky test is a bug. Fix it or quarantine it with an issue link, and record a `/lesson`.
   - A job stuck past its time limit is a bug. Lower its `timeout-minutes`, cancel it, re-run.
4. **Round 3 still red:** stop. Write the state in the handoff and ask a human.
5. **Green:** comment on the PR with the review verdict and checks summary. Record any lesson. Leave the merge to a human.
