#!/usr/bin/env bash
# Keeps agent docs short, linked and alive.
set -uo pipefail
fail=0
flag() { echo "$1"; fail=1; }
limit() { local f=$1 max=$2; [ -f "$f" ] || return 0; local n; n=$(wc -l < "$f" | tr -d ' ')
  [ "$n" -le "$max" ] || flag "TOO LONG  $f: $n lines (max $max). Cut what doesn't prevent mistakes."; }
limit AGENTS.md 150
limit template/AGENTS.md 40
limit template/.agentic/context.md 40
limit docs/hard-rules.md 40
limit docs/lessons.md 80
for f in .claude/commands/*.md .claude/agents/*.md; do limit "$f" 50; done

# every lane in ownership.yml points at paths that exist
if [ -f ownership.yml ]; then
  while IFS= read -r p; do
    [ -e "$p" ] || echo "WARN      ownership.yml path does not exist: $p"
  done < <(grep -oE '\[[^]]*\]' ownership.yml | tr -d '[]' | tr ',' '\n' | sed 's/^ *//; s/ *$//' | grep -v '^$')
fi

# relative markdown links resolve (fails on broken links)
while IFS= read -r m; do
  [ -n "$m" ] || continue
  file=${m%%:*}; link=${m#*](}; link=${link%)}
  # Bundled upstream files stay verbatim, so their own links are not ours to fix.
  [ "$(basename "$file")" != UPSTREAM.md ] && [ -e "$(dirname "$file")/UPSTREAM.md" ] && continue
  [ -e "$(dirname "$file")/$link" ] || flag "BROKEN    $file → $link"
done < <(grep -roE '\]\([^)#:]+\.md\)' --include='*.md' . \
  --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=.next \
  --exclude-dir=dist --exclude-dir=slop --exclude-dir=reports --exclude-dir=templates 2>/dev/null || true)

# lessons seen 3+ times must be promoted
if [ -f docs/lessons.md ]; then
  grep -nE '\(seen: ([3-9]|[1-9][0-9])\)' docs/lessons.md && { echo "PROMOTE   lessons above are seen 3+ times. Make them lint or hard rules."; fail=1; }
fi

# stale handoffs (> 14 days)
if [ -d work/handoffs ]; then
  find work/handoffs -name '*.md' ! -name '_template.md' -mtime +14 -exec echo "STALE     {} (older than 14 days)" \;
fi

[ $fail -eq 0 ] && echo "docs-check: ok"
exit $fail
