#!/bin/sh
# Daily database backup. Add to cron:  0 2 * * * /home/ubuntu/foodbridge/deploy/backup.sh
set -e
cd "$(dirname "$0")/.."
mkdir -p backups
docker compose exec -T db pg_dump -U foodbridge -d foodbridge | gzip > "backups/foodbridge-$(date +%F).sql.gz"
# keep the last 14 days
find backups -name 'foodbridge-*.sql.gz' -mtime +14 -delete
