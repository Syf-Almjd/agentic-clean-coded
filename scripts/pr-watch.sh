#!/usr/bin/env bash
# Waits for every check on a PR, then prints the failing job logs so the agent can fix them.
# Usage: scripts/pr-watch.sh [pr-number]   (default: PR of the current branch)
# Exit: 0 all green · 1 a check failed · 2 timed out or stuck · 3 could not read GitHub · 4 PR merged or closed meanwhile
# REQUIRED_WORKFLOWS (default "ci", or "agentic-checks" where there is no ci): workflows that must have run on the head commit before green counts.
set -uo pipefail
# Everything runs inside main, so bash parses the whole file before running.
# Editing this script while a watch is in progress can't corrupt the running copy.
main() {
  pr=${1:-$(gh pr view --json number --jq .number 2>/dev/null)}
  [ -n "$pr" ] || { echo "No PR for this branch. Open one first."; exit 1; }
  limit=${MAX_MINUTES:-45}; max=$((limit * 60)); waited=0; since_push=0
  grace=${START_GRACE_SECONDS:-180}   # a required workflow that has not started by then never will (path filter, typo, disabled)
  sha=$(gh pr view "$pr" --json headRefOid --jq .headRefOid) || exit 3
  # A repo adopted in place may have no "ci" workflow: fall back to the harness's own.
  default_required=ci
  grep -qsE '^name: *ci *$' .github/workflows/*.yml || { [ -f .github/workflows/agentic-checks.yml ] && default_required=agentic-checks; }
  echo "Watching PR #$pr at ${sha:0:7} (limit $limit min)"

  while :; do
    state=$(gh pr view "$pr" --json state,headRefOid --jq '"\(.state) \(.headRefOid)"') || exit 3
    [ "${state%% *}" = OPEN ] || { echo "PR #$pr is ${state%% *} — nothing to watch. Commits pushed after a merge are not on the base branch: open a new PR."; exit 4; }
    [ "${state#* }" = "$sha" ] || { sha=${state#* }; since_push=0; echo "New push: now watching ${sha:0:7}"; }

    # Done only when the required workflows have runs on the head commit and every run has completed.
    # Checks alone are not enough: right after a push only fast checks (or instantly skipped workflows) are listed.
    runs=$(gh run list --commit "$sha" --json status,workflowName 2>&1) || { echo "gh run list failed: $runs"; exit 3; }
    missing=""
    for w in ${REQUIRED_WORKFLOWS:-$default_required}; do jq -e --arg w "$w" 'any(.workflowName == $w)' <<< "$runs" >/dev/null || missing="$missing $w"; done
    if [ -n "$missing" ] && [ "$since_push" -ge "$grace" ]; then
      echo "STUCK: no run of required workflow(s)$missing on ${sha:0:7} after ${grace}s."
      echo "Check its 'on:' triggers and path filters, or set REQUIRED_WORKFLOWS."; exit 2
    fi
    open=$(jq '[.[] | select(.status != "completed")] | length' <<< "$runs")

    checks=$(gh pr checks "$pr" --json name,bucket,link 2>&1); rc=$?
    # gh pr checks: 0 = all passed, 1 = some failed, 8 = some pending. Anything else is a real error.
    case $rc in 0|1|8) ;; *) echo "gh pr checks failed (exit $rc): $checks"; exit 3 ;; esac
    jq -e . >/dev/null 2>&1 <<< "$checks" || checks='[]'   # right after a push gh prints "no checks reported" as text
    failed=$(jq -r '.[] | select(.bucket == "fail") | "\(.name)\t\(.link)"' <<< "$checks")

    [ -n "$failed" ] && break                         # fail fast: start fixing while the rest finish
    [ -z "$missing" ] && [ "$open" = 0 ] && break
    if [ "$waited" -ge "$max" ]; then
      echo "TIMEOUT after $limit min. Still running:"; jq -r '.[] | select(.status != "completed") | "  \(.workflowName)"' <<< "$runs"
      echo "A job this slow is a bug: add or lower its timeout-minutes, then cancel and re-run."; exit 2
    fi
    sleep 20; waited=$((waited + 20)); since_push=$((since_push + 20))
  done

  gh pr checks "$pr" 2>/dev/null | sed 's/^/  /'
  if [ -z "$failed" ]; then
    echo; gh pr view "$pr" --json labels,reviewDecision,mergeStateStatus --jq '"labels: \([.labels[].name]|join(",")) · review: \(if (.reviewDecision // "") == "" then "none" else .reviewDecision end) · merge state: \(.mergeStateStatus)"'
    cancelled=$(jq -r '.[] | select(.bucket == "cancel") | .name' <<< "$checks")
    # "cancel" is usually a run superseded by a newer push (concurrency), so it doesn't fail the PR.
    [ -n "$cancelled" ] && echo "note: cancelled checks (re-run if not superseded): $(tr '\n' ' ' <<< "$cancelled")"
    echo "ALL GREEN"; exit 0
  fi

  echo; echo "FAILED CHECKS — logs below. Fix the cause on this branch, push, and run this again."
  while IFS=$'\t' read -r name link; do
    job=$(sed -nE 's#.*/job/([0-9]+).*#\1#p' <<< "$link")
    echo; echo "======== $name  $link"
    if [ -n "$job" ]; then
      # The jobs API returns a finished job's log even while the rest of the run is still going.
      gh api "repos/{owner}/{repo}/actions/jobs/$job/logs" --allow-escape-sequences 2>/dev/null \
        | sed -E 's/^[0-9TZ:.-]+ //; s/\x1b\[[0-9;]*m//g' | sed '/^Post job cleanup/,$d' | grep -v '^##\[\(group\|endgroup\)' \
        | tail -n "${LOG_LINES:-60}"
    else
      echo "  (external check: open the link)"
    fi
  done <<< "$failed"
  exit 1
}
main "$@"
