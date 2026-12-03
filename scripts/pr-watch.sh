#!/usr/bin/env bash
# Waits for every check on a PR, then prints the failing job logs so the agent can fix them.
# Usage: scripts/pr-watch.sh [pr-number]   (default: PR of the current branch)
# Exit: 0 all green · 1 a check failed · 2 timed out or stuck (MAX_MINUTES, default 45)
set -uo pipefail
pr=${1:-$(gh pr view --json number --jq .number 2>/dev/null)}
[ -n "$pr" ] || { echo "No PR for this branch. Open one first."; exit 1; }
max=$(( ${MAX_MINUTES:-45} * 60 )); waited=0
echo "Watching checks on PR #$pr (limit ${MAX_MINUTES:-45} min)"
sleep 10   # give GitHub a moment to register checks after a push

while :; do
  checks=$(gh pr checks "$pr" --json name,bucket,link 2>/dev/null || echo "[]")
  pending=$(jq '[.[] | select(.bucket == "pending")] | length' <<< "$checks")
  failed=$(jq -r '.[] | select(.bucket == "fail" or .bucket == "cancel") | "\(.name)\t\(.link)"' <<< "$checks")
  [ "$pending" = 0 ] && [ "$(jq length <<< "$checks")" != 0 ] && break
  [ -n "$failed" ] && break   # fail fast: start fixing while the rest finish
  [ "$waited" -ge "$max" ] && { echo "TIMEOUT: still pending after ${MAX_MINUTES:-45} min:"; jq -r '.[] | select(.bucket=="pending") | "  \(.name)  \(.link)"' <<< "$checks"; echo "A job this slow is a bug: add or lower its timeout-minutes, then cancel and re-run."; exit 2; }
  sleep 20; waited=$((waited + 20))
done

gh pr checks "$pr" 2>/dev/null | sed 's/^/  /'
if [ -z "$failed" ]; then
  echo; gh pr view "$pr" --json labels,reviewDecision,mergeStateStatus --jq '"labels: \([.labels[].name]|join(",")) · review: \(.reviewDecision // "none") · merge state: \(.mergeStateStatus)"'
  echo "ALL GREEN"; exit 0
fi

echo; echo "FAILED CHECKS — logs below. Fix the cause on this branch, push, and run this again."
while IFS=$'\t' read -r name link; do
  job=$(sed -nE 's#.*/job/([0-9]+).*#\1#p' <<< "$link")
  echo; echo "======== $name  $link"
  if [ -n "$job" ]; then gh run view --job "$job" --log-failed 2>/dev/null | sed -E 's/^[^\t]*\t[^\t]*\t[^ ]* //' | tail -n "${LOG_LINES:-80}"
  else echo "  (external check: open the link)"; fi
done <<< "$failed"
exit 1
