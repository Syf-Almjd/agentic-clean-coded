---
name: sleep-eval
description: Run an unattended review of the past 24 hours and leave a morning report. Request nightly to repeat it.
---

Start a review now when explicitly invoked by the user or a scheduled run. Work unattended, skip blocked checks and record gaps instead of waiting for input. Leave code, index, history and external services untouched. Only write the local report and any explicitly requested schedule.

## Optional recurrence

Only when the user requests `nightly`, use the host's scheduling tool to run this skill in this project daily at their requested time (default 02:00 local). Reuse an existing matching schedule. Give the scheduled run this instruction: “Run sleep-eval once for the past 24 hours in this workspace. Write the morning report. Do not schedule another run.” Verify the saved project, time zone and next run. Report the schedule ID and how to disable it. If scheduling is unavailable or unverified, say so and continue this run. A remote checkout cannot see local edits.

## Review

1. Record the UTC window, workspace, branch and HEAD. Read project instructions, .agentic/context.md and CI. Use `git log --all --since-as-filter="24 hours ago" --format="%H %cI %s"` to identify commits across local refs. Inspect each changed patch, including merge resolutions, and the final state. Avoid double-counting shared commits. Check `git diff --cached`, `git diff` and `git ls-files --others --exclude-standard` separately. Local edits may predate the window. Exclude prior reports, secrets and generated outputs. Report incomplete history, missing Git or inaccessible files.
2. Group work by feature. Where supported, run independent read-only reviewers in parallel for correctness and compatibility, requirements and standards, and test coverage. Otherwise perform each pass yourself. Give reviewers the scope and relevant local tasks. Use the [review criteria](../review/references/code-review.md) if present, substituting this scope and skipping interactive setup. Trace user-visible failures and distinguish resolved issues from current defects.
3. Verify relevant checks against project documentation and CI. Run safe, bounded, noninteractive tests, builds and linters in isolation where feasible. Avoid installs, deployments, network writes, secret-dependent checks and destructive commands. Never switch branches or discard edits. Record commands, exit results and which revision or working tree each check covered. Flag untested branches and any changes during the run.
4. List deliberate shortcuts with the scan in [Ponytail's debt ledger](references/ponytail/ponytail-debt.md). Report new ones from this window, ones with no upgrade trigger and ones whose limit has been reached.
5. With an active `tasks.md`, name checked tasks whose behavior you could not confirm.

## Learn

Look for things worth remembering: a mistake that happened twice, a fix that was undone, a decision made only in chat or a commit, a context line that no longer matches the code. Use project files, Git and handoffs. If claude-mem or another personal memory tool is available, treat what it returns as a lead and confirm it in the repository.

Propose at most five changes, each as the exact line or patch with its evidence:

- a lesson in the format the lesson skill uses, or a higher count on an existing one
- a decision record, when the choice is hard to undo, surprising and had real alternatives
- a correction or removal in `.agentic/context.md`

Write them only in the report. Nothing becomes project memory until the user approves it. When the user returns and approves, apply exactly those and mark them in the report.

## Morning report

Create a new `.agentic/reports/sleep-eval-YYYYMMDDTHHMMSSZ.md` using the current UTC time. Refuse symlink destinations and use exclusive creation with a unique suffix on collision. If unwritable, return the report in chat.

Lead with the most important action. Include coverage by commit and local path, checks passed, failed or skipped, and outstanding findings ordered by impact. Give a file and line, evidence, reproduction and suggested next task for each finding. Report no changes or incomplete coverage explicitly. Never mark skipped checks as passed. Add a section "Waiting for your approval" with the numbered proposals. Include tokens and cost only if the host reports them. Write the report in full sentences even when a terse chat style is active. Count earlier reports whose proposals nobody answered and suggest deleting old ones, but do not delete them. If `.agentic/context.md` has a "Set up with" credit line, copy it as the report's last line. Otherwise add no credit. Finish with the report path and schedule status.
