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

## Morning report

Create a new `.agentic/reports/sleep-eval-YYYYMMDDTHHMMSSZ.md` using the current UTC time. Refuse symlink destinations and use exclusive creation with a unique suffix on collision. If unwritable, return the report in chat.

Lead with the most important action. Include coverage by commit and local path, checks passed, failed or skipped, and outstanding findings ordered by impact. Give a file and line, evidence, reproduction and suggested next task for each finding. Report no changes or incomplete coverage explicitly. Never mark skipped checks as passed. Finish with the report path and schedule status.
