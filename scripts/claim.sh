#!/usr/bin/env bash
# Usage: scripts/claim.sh <task-id> <lane> [budget-hours]
set -euo pipefail
task=${1:?task id}; lane=${2:?lane}; budget=${3:-4}
grep -qE "^  $lane:" ownership.yml || { echo "Unknown lane '$lane'. See ownership.yml."; exit 1; }
mkdir -p work/claims
for f in work/claims/*.md; do
  [ -e "$f" ] && [ "$(basename "$f")" != _template.md ] || continue
  if grep -q "^Lane: $lane$" "$f"; then echo "Lane '$lane' is already claimed in $f:"; cat "$f"; exit 1; fi
done
branch=$(git branch --show-current)
[ -n "$branch" ] || { echo "Detached HEAD: check out a branch first."; exit 1; }
cat > "work/claims/$task.md" <<CLAIM
# Claim: $task
Lane: $lane
Person: $(git config user.name || echo unknown)   Agent: ${AGENT_MODEL:-unknown}   Branch: $branch
Claimed: $(date -u +%Y-%m-%dT%H:%MZ)   Budget: ${budget}h
Spec: docs/specs/${task%%-*}-*.md
CLAIM
echo "Claimed $task on lane $lane. work/claims/$task.md stays local; tell others which lane you hold."
