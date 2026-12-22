#!/bin/bash
set -euo pipefail
umask 077
cd /home/azureuser/api-observer
dc=(docker compose -f docker-compose.yml -f compose.azure.yml)
dir=/var/backups/api-observer
install -d -m 700 "$dir"
dest="$dir/$(date -u +%F).archive.gz"
trap 'rm -f "$dest.tmp"' EXIT
"${dc[@]}" exec -T mongodb sh -ec '
  umask 077
  cfg=$(mktemp)
  trap "rm -f $cfg" EXIT
  printf "password: %s\n" "$DB_PASSWORD" > "$cfg"
  mongodump --config="$cfg" -u observer --db api-observability --authenticationDatabase api-observability --archive --gzip --quiet
' > "$dest.tmp"
gzip -t "$dest.tmp"
mv "$dest.tmp" "$dest"
find "$dir" -maxdepth 1 -name '*.archive.gz' -type f -mtime +5 -delete
