#!/bin/bash
set -euo pipefail
cd "$HOME/api-observer"
umask 077
if [ ! -e .env ]; then
  {
    echo "SITE=$1"
    echo "OWNER_IP=${SSH_CONNECTION%% *}"
    for name in DB_PASSWORD DB_ROOT_PASSWORD AUTH_JWT_SECRET GRAFANA_PASSWORD; do
      echo "$name=$(openssl rand -hex 48)"
    done
  } > .env
fi
dc=(sudo docker compose -f docker-compose.yml -f compose.azure.yml)
"${dc[@]}" config -q
"${dc[@]}" --parallel 2 build > "$HOME/build.log" 2>&1
"${dc[@]}" up -d --no-build > "$HOME/start.log" 2>&1
"${dc[@]}" ps --format '{{.Service}} {{.Status}} {{.Ports}}'
