#!/bin/sh
# Deploy (or update) FoodBridge on an AWS EC2 Ubuntu server, in one command, from your Mac.
#
#   ./deploy/deploy-ec2.sh <ELASTIC_IP> <path/to/key.pem>
#
# First run: installs Docker, adds swap, copies the code and settings, builds and starts
# the app + database + HTTPS, and schedules a daily database backup.
# Later runs: copies the new code and rebuilds. The database is kept.
set -e

IP="$1"
KEY="$2"
if [ -z "$IP" ] || [ ! -f "$KEY" ]; then
  echo "Usage: ./deploy/deploy-ec2.sh <ELASTIC_IP> <path/to/key.pem>"
  exit 1
fi

cd "$(dirname "$0")/.."
if [ ! -f .env.ec2 ]; then
  echo ".env.ec2 is missing. Create it from .env.docker.example first."
  exit 1
fi

# Fill in the free sslip.io address from the IP the first time.
if grep -q '^DOMAIN=__ELASTIC_IP__' .env.ec2; then
  DASHED=$(echo "$IP" | tr '.' '-')
  sed -i.bak "s/^DOMAIN=__ELASTIC_IP__\.sslip\.io/DOMAIN=${DASHED}.sslip.io/" .env.ec2 && rm -f .env.ec2.bak
fi
DOMAIN=$(grep '^DOMAIN=' .env.ec2 | cut -d= -f2)

chmod 400 "$KEY"
SSH_OPTS="-i $KEY -o StrictHostKeyChecking=accept-new"

echo "==> Copying code to ubuntu@$IP:~/foodbridge"
ssh $SSH_OPTS "ubuntu@$IP" 'mkdir -p ~/foodbridge'
rsync -az --delete \
  --exclude node_modules --exclude .next --exclude .data --exclude '.env*' \
  --exclude .vercel --exclude .claude --exclude backups --exclude .git \
  -e "ssh $SSH_OPTS" ./ "ubuntu@$IP:~/foodbridge/"

echo "==> Copying settings (.env.ec2 -> ~/foodbridge/.env)"
scp $SSH_OPTS .env.ec2 "ubuntu@$IP:~/foodbridge/.env"
ssh $SSH_OPTS "ubuntu@$IP" 'chmod 600 ~/foodbridge/.env'

echo "==> Setting up the server and starting FoodBridge (first build takes a few minutes)"
ssh $SSH_OPTS "ubuntu@$IP" 'bash -s' <<'REMOTE'
set -e
if ! command -v docker >/dev/null 2>&1; then
  echo "--> Installing Docker"
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker ubuntu
fi
if ! sudo swapon --show | grep -q /swapfile; then
  echo "--> Adding 2 GB swap"
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile >/dev/null
  sudo swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi
cd ~/foodbridge
chmod +x deploy/*.sh
sudo docker compose up -d --build
sudo docker image prune -f >/dev/null
mkdir -p backups
if ! crontab -l 2>/dev/null | grep -q 'deploy/backup.sh'; then
  (crontab -l 2>/dev/null; echo "0 2 * * * /home/ubuntu/foodbridge/deploy/backup.sh >> /home/ubuntu/foodbridge/backups/cron.log 2>&1") | crontab -
fi
echo
sudo docker compose ps --format 'table {{.Service}}\t{{.Status}}'
REMOTE

echo
echo "==> Done. Open: https://$DOMAIN"
echo "    Admin login: ADMIN_EMAIL / ADMIN_PASSWORD in .env.ec2"
echo "    (The HTTPS certificate is issued on the first visit; give it ~30 seconds.)"
