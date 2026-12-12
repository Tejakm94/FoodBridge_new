#!/bin/sh
# Run ON the EC2 server, from the project folder you cloned with git:
#
#   ./deploy/server-setup.sh           write a production .env and (re)start FoodBridge
#   ./deploy/server-setup.sh --fresh   same, but first DELETE the database (all accounts and data)
#
# It replaces the Mac test settings (.env with DOMAIN=localhost, ports 8080/8443, demo data)
# with server settings: DOMAIN=<your-ip>.sslip.io, ports 80/443, new random secrets, no demo data.
# The old .env is kept as .env.mac-backup.
set -e
cd "$(dirname "$0")/.."

FRESH=0
[ "$1" = "--fresh" ] && FRESH=1

if ! command -v docker >/dev/null 2>&1; then
  echo "--> Installing Docker"
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$(id -un)"
fi
if ! sudo swapon --show | grep -q /swapfile; then
  echo "--> Adding 2 GB swap (the build needs it on small servers)"
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile >/dev/null
  sudo swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

get() { [ -f .env ] && grep "^$1=" .env | head -1 | cut -d= -f2- || true; }

IP=$(curl -fsS https://checkip.amazonaws.com | tr -d '[:space:]')
[ -n "$IP" ] || { echo "Could not find this server's public IP."; exit 1; }

# Keep a real domain if one is already set; otherwise use the free sslip.io name for the IP.
DOMAIN=$(get DOMAIN)
case "$DOMAIN" in
  ""|localhost|*__ELASTIC_IP__*|foodbridge.example.com|*.sslip.io) DOMAIN="$(echo "$IP" | tr '.' '-').sslip.io" ;;
esac

ADMIN_EMAIL=$(get ADMIN_EMAIL)
[ -n "$ADMIN_EMAIL" ] || ADMIN_EMAIL=admin@foodbridge.local

if [ "$FRESH" = 1 ]; then
  echo "--> --fresh: deleting the database and HTTPS data"
  sudo docker compose down -v --remove-orphans 2>/dev/null || true
fi

# Postgres keeps the password it was first created with, so reuse it while the database exists.
if sudo docker volume ls -q | grep -q "_pgdata$" && [ -n "$(get POSTGRES_PASSWORD)" ]; then
  POSTGRES_PASSWORD=$(get POSTGRES_PASSWORD)
  DB_KEPT=1
else
  POSTGRES_PASSWORD=$(openssl rand -hex 32)
  DB_KEPT=0
fi
SESSION_SECRET=$(openssl rand -hex 32)
ADMIN_PASSWORD=$(openssl rand -hex 12)

[ -f .env ] && cp .env .env.mac-backup
umask 077
cat > .env <<EOF
# FoodBridge server settings, written by deploy/server-setup.sh
DOMAIN=$DOMAIN
HTTP_PORT=80
HTTPS_PORT=443
POSTGRES_PASSWORD=$POSTGRES_PASSWORD
SESSION_SECRET=$SESSION_SECRET
ADMIN_EMAIL=$ADMIN_EMAIL
ADMIN_PASSWORD=$ADMIN_PASSWORD
SEED_DEMO=false
DEMO_PASSWORD=
EOF
chmod 600 .env
[ -f .env.mac-backup ] && chmod 600 .env.mac-backup

# .env is tracked in git; stop this server's copy from blocking "git pull".
if git ls-files --error-unmatch .env >/dev/null 2>&1; then
  git update-index --skip-worktree .env
fi

echo "--> Building and starting (first build takes a few minutes)"
sudo docker compose up -d --build --force-recreate
sudo docker image prune -f >/dev/null

echo
sudo docker compose ps --format 'table {{.Service}}\t{{.Status}}'
echo
echo "==> Open: https://$DOMAIN   (the HTTPS certificate is issued on the first visit; allow ~30 s)"
echo "    Ports 80 and 443 must be open to Anywhere in the EC2 security group."
if [ "$DB_KEPT" = 1 ]; then
  echo "    Existing database kept. The admin account keeps its OLD password, and any demo data stays."
  echo "    For a clean start (deletes all data): ./deploy/server-setup.sh --fresh"
else
  echo "    Admin login: $ADMIN_EMAIL / see ADMIN_PASSWORD in .env   (grep ADMIN_PASSWORD .env)"
fi
