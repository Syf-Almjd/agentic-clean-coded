#!/usr/bin/env bash
# Prints the minimum PR type for the diff against a base ref (default origin/main).
# With --check <label>, exits 1 if the label is lower than detected. See docs/pr-types.md.
set -euo pipefail
base=origin/main; check=""
while [ $# -gt 0 ]; do case $1 in --check) check=$2; shift 2;; *) base=$1; shift;; esac; done
files=$(git diff --name-only "$base"...HEAD)
added=$(git diff "$base"...HEAD -- . ':(exclude)*.test.*' ':(exclude)*.spec.*' ':(exclude)*_test.*' ':(exclude)test_*.py' ':(exclude)docs/*' ':(exclude)*.md' ':(exclude)research/*' ':(exclude)scripts/pr-type-detect.sh' ':(exclude).claude/hooks/*' | grep '^+' | grep -v '^+++' || true)
level=0; why="docs, tests, styles or research only"
bump() { if [ "$1" -gt "$level" ]; then level=$1; why=$2; fi; }
echo "$files" | grep -qvE '(\.md$|\.test\.[^/]+$|\.spec\.[^/]+$|_test\.[^/]+$|(^|/)test_[^/]+\.py$|\.css$|^research/|^work/|^$)' && bump 1 "code changed"
echo "$files" | grep -qE '(^migrations/|/migrations/|^packages/contracts/|^apps/mobile/)' && bump 2 "migration, contract or mobile change"
echo "$added" | grep -qE '(sendMail|payments\.charge|\.publish\()' && bump 3 "adds code that sends email, charges or publishes"
echo "$added" | grep -qiE '(\bDROP (TABLE|DATABASE|SCHEMA)\b|\bTRUNCATE\b|prevent_destroy *= *false|deletion_protection *= *false)' && bump 4 "drops data or disables deletion protection"
names=(0-trivial 1-two-way 2-coordinated 3-one-way 4-destructive)
echo "${names[$level]}  ($why)"
if [ -n "$check" ]; then
  have=${check%%-*}
  [ "$have" -ge "$level" ] || { echo "PR label $check is lower than detected ${names[$level]}. Raise it."; exit 1; }
fi
