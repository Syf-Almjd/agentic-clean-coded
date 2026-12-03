#!/usr/bin/env bash
# Checks the machine can run everything. Exit 1 if a required tool is missing.
set -u
fail=0
check() { local name=$1 req=$2; shift 2
  if command -v "$name" >/dev/null 2>&1; then printf "  ok    %-10s %s\n" "$name" "$("$@" 2>/dev/null | head -1)"
  elif [ "$req" = required ]; then printf "  MISS  %-10s required\n" "$name"; fail=1
  else printf "  skip  %-10s optional\n" "$name"; fi; }
echo "tools"
check node required node --version
check pnpm required pnpm --version
check docker required docker --version
check git required git --version
check flutter optional flutter --version
check terraform optional terraform version
check helm optional helm version --short
check kubectl optional kubectl version --client
echo "environment"
docker info >/dev/null 2>&1 && echo "  ok    docker daemon running" || { echo "  MISS  docker daemon not running"; fail=1; }
[ -f .env ] && echo "  ok    .env present" || echo "  warn  no .env (cp .env.example .env)"
[ -d node_modules ] && echo "  ok    dependencies installed" || echo "  warn  run pnpm install"
for p in 3000 5432 8080 8025; do lsof -iTCP:$p -sTCP:LISTEN >/dev/null 2>&1 && echo "  info  port $p in use"; done
exit $fail
