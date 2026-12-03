#!/usr/bin/env bash
# Keeps agent docs short, linked and alive.
set -uo pipefail
fail=0
limit() { local f=$1 max=$2; [ -f "$f" ] || return 0; local n; n=$(wc -l < "$f" | tr -d ' ')
  [ "$n" -le "$max" ] || { echo "TOO LONG  $f: $n lines (max $max). Cut what doesn't prevent mistakes."; fail=1; }; }
limit AGENTS.md 150
limit docs/hard-rules.md 40
limit docs/lessons.md 80
for f in apps/*/AGENTS.md services/*/AGENTS.md packages/*/AGENTS.md; do limit "$f" 40; done
for f in .claude/commands/*.md .claude/agents/*.md; do limit "$f" 50; done

# every service and app has an AGENTS.md
for d in services/*/ apps/*/; do [ -f "$d/AGENTS.md" ] || { echo "MISSING   ${d}AGENTS.md"; fail=1; }; done
# every lane in ownership.yml points at paths that exist
grep -oE '\[[^]]*\]' ownership.yml | tr -d '[]' | tr ',' '\n' | sed 's/^ *//' | grep -v '^$' | while read -r p; do
  [ -e "$p" ] || echo "WARN      ownership.yml path does not exist: $p"; done
# relative markdown links resolve
grep -roE '\]\([^)#:]+\.md\)' --include='*.md' . --exclude-dir=node_modules | while IFS= read -r m; do
  file=${m%%:*}; link=${m#*](}; link=${link%)}; [ -e "$(dirname "$file")/$link" ] || echo "BROKEN    $file → $link"; done
# lessons seen 3+ times must be promoted
grep -nE '\(seen: ([3-9]|[1-9][0-9])\)' docs/lessons.md && { echo "PROMOTE   lessons above are seen 3+ times. Make them lint or hard rules."; fail=1; }
# stale handoffs (> 14 days)
find work/handoffs -name '*.md' ! -name '_template.md' -mtime +14 -exec echo "STALE     {} (older than 14 days)" \;
[ $fail -eq 0 ] && echo "docs-check: ok"
exit $fail
