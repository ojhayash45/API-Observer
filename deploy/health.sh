#!/bin/bash
set -euo pipefail
cd /home/azureuser/api-observer
site=$(sed -n 's/^SITE=//p' .env)
for path in / /api/health; do
  curl -fsS --max-time 15 "https://$site$path" >/dev/null || logger -p user.err -t api-observer "Health check failed for $path"
done
