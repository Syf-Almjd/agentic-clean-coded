#!/usr/bin/env bash
# Stops notification while the stack runs and checks that registration still works, then restores it.
set -euo pipefail
dc="docker compose -f infra/docker/compose.yml"
api=${API_URL:-http://localhost:8080}
echo "chaos: stopping notification"
$dc stop notification >/dev/null
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$api/identity/register" -H 'content-type: application/json' \
  -d "{\"email\":\"chaos-$RANDOM-$(date +%s)@example.test\",\"password\":\"chaos-pass-1\",\"name\":\"Chaos\"}")
$dc start notification >/dev/null
if [ "$code" = 201 ]; then echo "chaos: PASS registration survived notification outage"; else echo "chaos: FAIL got HTTP $code"; exit 1; fi
