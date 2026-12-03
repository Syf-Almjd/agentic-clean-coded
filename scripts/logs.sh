#!/usr/bin/env bash
# Usage: scripts/logs.sh <request-id>   → every log line from every service for that request, in order.
id=${1:?request id}
docker compose -f infra/docker/compose.yml logs --no-color --timestamps 2>/dev/null | grep -F "$id" | sort -k2
echo "Trace: http://localhost:16686/search?tags=%7B%22http.request.header.x_request_id%22%3A%22$id%22%7D"
