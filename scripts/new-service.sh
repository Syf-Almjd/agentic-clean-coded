#!/usr/bin/env bash
# Usage: scripts/new-service.sh <name> <port>
set -euo pipefail
name=${1:?name}; port=${2:?port}
[[ $name =~ ^[a-z][a-z0-9-]*$ ]] || { echo "name must be lowercase kebab-case"; exit 1; }
dest=services/$name; [ ! -e "$dest" ] || { echo "$dest exists"; exit 1; }
cp -R scripts/templates/service "$dest"
find "$dest" -type f -exec sed -i.bak -e "s/__NAME__/$name/g" -e "s/__PORT__/$port/g" {} \; -exec rm -f {}.bak \;
mv "$dest/package.json.tpl" "$dest/package.json"
cat > "infra/k8s/values/$name.yaml" <<V
name: $name
port: $port
V
echo "Created $dest. Still to do (lanes: infra, gateway, contracts):"
echo "  1. ownership.yml:          $name: [services/$name/, infra/k8s/values/$name.yaml]"
echo "  2. infra/docker/compose.yml: copy the notification block, SERVICE: $name, port $port"
echo "  3. services/gateway/src/routes.ts if clients call it"
echo "  4. packages/contracts: its schemas and routes"
echo "  5. pnpm install && pnpm --filter @app/$name test"
