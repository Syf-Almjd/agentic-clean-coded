#!/usr/bin/env bash
# Non-destructively overlays the agentic harness onto an existing repository so you can
# use this workflow moving forward without replacing or rewriting existing code today.
# Usage: scripts/adopt.sh <target-dir> [--dry-run] [--force] [--no-ci]
set -euo pipefail

main() {
  local target="" dry_run=0 force=0 no_ci=0
  while [ $# -gt 0 ]; do
    case "$1" in
      --dry-run) dry_run=1; shift ;;
      --force) force=1; shift ;;
      --no-ci) no_ci=1; shift ;;
      -h|--help)
        echo "Usage: scripts/adopt.sh <target-dir> [--dry-run] [--force] [--no-ci]"
        exit 0 ;;
      -*) echo "Unknown flag: $1" >&2; exit 1 ;;
      *)
        [ -z "$target" ] || { echo "Unexpected argument: $1" >&2; exit 1; }
        target="$1"; shift ;;
    esac
  done

  [ -n "$target" ] || { echo "Usage: scripts/adopt.sh <target-dir> [--dry-run] [--force] [--no-ci]" >&2; exit 1; }
  [ -d "$target" ] || { echo "Target directory does not exist: $target" >&2; exit 1; }

  local src_root dst_root
  src_root=$(cd "$(dirname "$0")/.." && pwd)
  dst_root=$(cd "$target" && pwd)
  [ "$src_root" != "$dst_root" ] || { echo "Refusing to run adopt.sh on the template repository itself." >&2; exit 1; }

  local created=0 skipped=0 overwritten=0

  copy_file() {
    local src=$1 rel=$2 dst="$dst_root/$2"
    if [ -e "$dst" ] && [ "$force" -eq 0 ]; then
      echo "  SKIP    $rel (exists)"
      skipped=$((skipped + 1))
      return 0
    fi
    local verb="CREATE "
    if [ -e "$dst" ]; then verb="REPLACE"; overwritten=$((overwritten + 1)); else created=$((created + 1)); fi
    echo "  $verb $rel"
    if [ "$dry_run" -eq 0 ]; then
      mkdir -p "$(dirname "$dst")"
      cp "$src" "$dst"
      [ -x "$src" ] && chmod +x "$dst" || true
    fi
  }

  write_text() {
    local rel=$1 content=$2 dst="$dst_root/$1"
    if [ -e "$dst" ] && [ "$force" -eq 0 ]; then
      echo "  SKIP    $rel (exists)"
      skipped=$((skipped + 1))
      return 0
    fi
    local verb="CREATE "
    if [ -e "$dst" ]; then verb="REPLACE"; overwritten=$((overwritten + 1)); else created=$((created + 1)); fi
    echo "  $verb $rel"
    if [ "$dry_run" -eq 0 ]; then
      mkdir -p "$(dirname "$dst")"
      printf "%s" "$content" > "$dst"
    fi
  }

  echo "Adopting agentic harness into $dst_root$([ "$dry_run" -eq 1 ] && echo ' (dry-run)' || true)"

  # Universal slash commands (excludes monorepo-only /unslop and /sleep-eval)
  local cmds=(adopt build claim handoff lesson plan pr-check research review ship start)
  for c in "${cmds[@]}"; do copy_file "$src_root/.claude/commands/$c.md" ".claude/commands/$c.md"; done

  # Universal subagents (excludes slop-only archaeologist and migrator)
  local agents=(orchestrator implementer test-writer reviewer evaluator spec-auditor researcher)
  for a in "${agents[@]}"; do copy_file "$src_root/.claude/agents/$a.md" ".claude/agents/$a.md"; done

  # Safety hooks + settings
  for f in lib.mjs guard.mjs ownership-check.mjs stop-reminder.mjs hooks.test.mjs; do
    copy_file "$src_root/.claude/hooks/$f" ".claude/hooks/$f"
  done
  local had_settings=0
  [ -e "$dst_root/.claude/settings.json" ] && had_settings=1
  copy_file "$src_root/.claude/settings.json" ".claude/settings.json"

  # Docs, specs, decisions, work, research
  for f in hard-rules.md architecture.md lessons.md collaboration.md pr-types.md stack-guide.md adopting-existing-code.md; do
    copy_file "$src_root/docs/$f" "docs/$f"
  done
  copy_file "$src_root/docs/specs/_template.md" "docs/specs/_template.md"
  copy_file "$src_root/docs/decisions/_template.md" "docs/decisions/_template.md"
  copy_file "$src_root/work/claims/_template.md" "work/claims/_template.md"
  copy_file "$src_root/work/handoffs/_template.md" "work/handoffs/_template.md"
  copy_file "$src_root/research/README.md" "research/README.md"
  copy_file "$src_root/research/_template.md" "research/_template.md"

  # Harness scripts
  for f in arch-check.mjs docs-check.sh claim.sh pr-type-detect.sh pr-watch.sh freshness.mjs; do
    copy_file "$src_root/scripts/$f" "scripts/$f"
  done

  # GitHub PR template & standalone CI workflow
  copy_file "$src_root/.github/pull_request_template.md" ".github/pull_request_template.md"
  if [ "$no_ci" -eq 0 ]; then
    copy_file "$src_root/scripts/templates/adopt/agentic-checks.yml" ".github/workflows/agentic-checks.yml"
  fi

  # Starter entry points (never overwrite existing files unless --force)
  copy_file "$src_root/scripts/templates/adopt/AGENTS.md" "AGENTS.md"
  write_text "CLAUDE.md" $'@AGENTS.md\n'

  # Auto-detect existing top-level directories for ownership.yml and .agentic.json
  local code_candidates=(src app apps services packages backend frontend api lib server client)
  local extra_candidates=(tests infra scripts)
  local detected_code=() detected_all=()
  for d in "${code_candidates[@]}"; do
    if [ -d "$dst_root/$d" ]; then detected_code+=("$d"); detected_all+=("$d"); fi
  done
  for d in "${extra_candidates[@]}"; do
    if [ -d "$dst_root/$d" ]; then detected_all+=("$d"); fi
  done

  local ownership_content="# Lanes: which paths an agent holding a claim on that lane may edit.\n# Auto-generated by scripts/adopt.sh — refine with /adopt.\nshared: [work/, docs/lessons.md, docs/specs/, reports/]\nlanes:\n  docs:         [docs/, AGENTS.md]\n  research:     [research/, docs/decisions/]\n"
  for d in "${detected_all[@]}"; do
    ownership_content+="  ${d}: [${d}/]\n"
  done
  write_text "ownership.yml" "$(printf "%b" "$ownership_content")"

  local roots_json=""
  if [ "${#detected_code[@]}" -gt 0 ]; then
    for d in "${detected_code[@]}"; do
      roots_json+="${roots_json:+, }\"$d\""
    done
  fi
  local agentic_json
  agentic_json=$(printf '{\n  "mode": "incremental",\n  "roots": [%s],\n  "maxLines": 300,\n  "ignore": []\n}\n' "$roots_json")
  write_text ".agentic.json" "$agentic_json"

  # Ensure reports/.gitkeep exists so shared path in ownership.yml exists
  write_text "reports/.gitkeep" ""

  # .gitattributes: merge=union for docs/lessons.md
  local gitattr="$dst_root/.gitattributes"
  if [ -f "$gitattr" ] && grep -qxF "docs/lessons.md merge=union" "$gitattr"; then
    echo "  SKIP    .gitattributes (already has docs/lessons.md merge=union)"
  else
    echo "  APPEND  .gitattributes (docs/lessons.md merge=union)"
    if [ "$dry_run" -eq 0 ]; then
      printf "\ndocs/lessons.md merge=union\n" >> "$gitattr"
    fi
  fi

  # Snapshot existing violations into .arch-baseline.json so CI is green on day 1
  if [ "$dry_run" -eq 0 ]; then
    if [ ! -e "$dst_root/.arch-baseline.json" ] || [ "$force" -eq 1 ]; then
      node "$dst_root/scripts/arch-check.mjs" "$dst_root" --write-baseline
    else
      echo "  SKIP    .arch-baseline.json (exists)"
    fi
  else
    echo "  CREATE  .arch-baseline.json (via arch-check --write-baseline)"
  fi

  echo ""
  echo "Done: $created created, $overwritten replaced, $skipped skipped."
  if [ "$had_settings" -eq 1 ] && [ "$force" -eq 0 ]; then
    echo "Note: .claude/settings.json already existed and was skipped. Merge hooks from $src_root/.claude/settings.json manually."
  fi
  echo "Next steps in $dst_root:"
  echo "  1. Verify harness: scripts/docs-check.sh && node scripts/arch-check.mjs && node --test .claude/hooks/hooks.test.mjs"
  echo "  2. Open your agent and run /adopt to finish mapping lanes and project commands."
  echo "  3. Create the five risk labels, or the pr-type check fails:"
  echo "     for l in 0-trivial 1-two-way 2-coordinated 3-one-way 4-destructive; do gh label create \$l; done"
  echo "  4. Run /start for your next feature."
}

main "$@"
