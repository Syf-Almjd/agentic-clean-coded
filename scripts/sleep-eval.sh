#!/usr/bin/env bash
# Full unattended evaluation. Writes reports/eval-<date>.md. Never stops early: every step runs and is reported.
set -uo pipefail
cd "$(dirname "$0")/.."
date=$(date +%Y-%m-%d-%H%M); report=reports/eval-$date.md; logs=reports/eval-$date; mkdir -p "$logs"
dc="docker compose -f infra/docker/compose.yml"
pass=0; failn=0
echo "# Sleep eval $date" > "$report"
echo "" >> "$report"; echo "| Step | Result | Seconds | Log |" >> "$report"; echo "|---|---|---|---|" >> "$report"
step() { local name=$1; shift; local t0=$SECONDS
  if "$@" > "$logs/$name.log" 2>&1; then r=PASS; pass=$((pass+1)); else r=FAIL; failn=$((failn+1)); fi
  echo "| $name | $r | $((SECONDS-t0)) | $logs/$name.log |" >> "$report"; echo "$r  $name"; }
wait_up() { for _ in $(seq 1 90); do curl -sf http://localhost:8080/health >/dev/null && curl -sf http://localhost:3000 >/dev/null && return 0; sleep 2; done; return 1; }

step doctor        scripts/doctor.sh
step hooks         node --test .claude/hooks/hooks.test.mjs
step scripts       node --test scripts/scripts.test.mjs
step docs          scripts/docs-check.sh
step architecture  node scripts/arch-check.mjs
step freshness     node scripts/freshness.mjs --strict
step build         pnpm turbo run build
step typecheck     pnpm turbo run typecheck
step unit          pnpm turbo run test --filter './packages/*' --filter './services/*'
step contract      pnpm run contract
step legacy        pnpm --filter legacy-tests test
step stack-up      bash -c "$dc up -d --build --wait --wait-timeout 180"
step stack-ready   wait_up
step integration   env DATABASE_URL=postgres://app:app@localhost:5432/app pnpm --filter @app/identity test
step e2e           pnpm --filter e2e test
step chaos         scripts/chaos.sh
step mutation      pnpm --filter @app/identity mutation
step mobile        bash -c "command -v flutter >/dev/null || { echo 'flutter not installed, skipped'; exit 0; }; cd apps/mobile && flutter test"
$dc logs --no-color > "$logs/stack.log" 2>&1
$dc down >/dev/null 2>&1

{ echo ""; echo "**$pass passed, $failn failed.** Playwright report: reports/playwright/html/index.html"; echo ""; echo "## Summary"; echo "_The agent running /sleep-eval fills this: cause, request ids, owning lane, task line per failure._"; } >> "$report"
echo "Report: $report"
[ $failn -eq 0 ]
