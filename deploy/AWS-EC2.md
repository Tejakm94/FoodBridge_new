# Host FoodBridge on AWS EC2 with Docker

One EC2 server runs three containers:

| Container | Image | Job |
|---|---|---|
| `app` | `foodbridge-app` (built from `Dockerfile`) | The FoodBridge website |
| `db` | `postgres:17-alpine` | The database. Data is kept in the `pgdata` Docker volume |
| `caddy` | `caddy:2-alpine` | Public entry point on ports 80/443. Gets and renews a free HTTPS certificate |

HTTPS is required, not optional: phones only share **live location** with secure (https) sites.
Without a domain, the site uses a free `sslip.io` address made from the server's IP
(for example `13-233-10-5.sslip.io`), and HTTPS still works.

---

## Quick route: one command from your Mac

1. Do step 1 below (launch the server, open ports 22/80/443, attach an Elastic IP).
2. Your settings are already in `.env.ec2`: random secrets, admin email and admin password.
   `DOMAIN` is filled in from the IP automatically.
3. Run this from the `Claude_Foodbridge` folder:

```bash
./deploy/deploy-ec2.sh <ELASTIC_IP> ~/Downloads/foodbridge.pem
```

It installs Docker, adds swap, copies the code and settings, starts the app with HTTPS, and schedules
daily backups. Run the same command again to release a new version; the database is kept.

## Quick route 2: you cloned the repo on the server with git

The `.env` in git is for testing on a Mac (`DOMAIN=localhost`, ports 8080/8443, demo data). Don't run
the server on it. In the cloned folder on the server, run:

```bash
./deploy/server-setup.sh
```

It writes a server `.env` (sslip.io address from the server's IP, ports 80/443, new secrets, no demo
data), keeps the old one as `.env.mac-backup`, and builds and starts everything. To also wipe the
database for a clean start (deletes all accounts and data): `./deploy/server-setup.sh --fresh`.
To update later: `git pull && sudo docker compose up -d --build`.

The manual steps below do the same thing by hand.

---

## 1. Launch the server (AWS Console → EC2 → Launch instance)

- **Region:** Asia Pacific (Mumbai) `ap-south-1` (or Hyderabad `ap-south-2`), closest to users in India.
- **AMI:** Ubuntu Server 24.04 LTS.
- **Instance type:** `t4g.small` (2 vCPU, 2 GB, ARM, low cost) or `t3.small` (x86). 1 GB machines are too small to build the app.
- **Key pair:** create one and download the `.pem` file.
- **Storage:** 20 GB gp3.
- **Security group (firewall):**
  - SSH (22): **My IP** only
  - HTTP (80): Anywhere
  - HTTPS (443): Anywhere

Then go to **EC2 → Elastic IPs → Allocate** and associate the address with the instance, so the IP never changes.

## 2. Point your domain at it (skip if using sslip.io)

At your domain registrar (or Route 53), add an **A record**: `foodbridge.yourdomain.com → <Elastic IP>`.
Then set `DOMAIN=foodbridge.yourdomain.com` in `.env.ec2` and run the deploy command again.

## 3. Install Docker on the server

```bash
ssh -i foodbridge.pem ubuntu@<Elastic IP>
```

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
# add 2 GB swap so the build never runs out of memory
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
exit
```

Log in again so the `docker` group applies.

## 4. Copy the code to the server

From your Mac, in the `Claude_Foodbridge` folder:

```bash
rsync -av --exclude node_modules --exclude .next --exclude .data --exclude '.env*' --exclude .vercel -e "ssh -i foodbridge.pem" ./ ubuntu@<Elastic IP>:~/foodbridge/
```

Or push the project to a private GitHub repo and `git clone` it on the server.

## 5. Settings

On the server:

```bash
cd ~/foodbridge
cp .env.docker.example .env
openssl rand -hex 32   # run twice: once for POSTGRES_PASSWORD, once for SESSION_SECRET
nano .env
```

Fill in `DOMAIN`, `POSTGRES_PASSWORD`, `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and keep `SEED_DEMO=false`.

## 6. Start it

```bash
docker compose up -d --build
docker compose ps          # all three should be "Up" (app and db "healthy")
docker compose logs -f app # Ctrl+C to stop watching
```

Open `https://<your domain>`. The first visit takes a few seconds while Caddy gets the certificate.
Log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`, or use the "Admin login" link at the bottom of any page.

## Everyday tasks

| Task | Command (in `~/foodbridge`) |
|---|---|
| Deploy a new version | copy code again (step 4), then `docker compose up -d --build` |
| Restart | `docker compose restart app` |
| See errors | `docker compose logs --tail 200 app` |
| Back up database now | `./deploy/backup.sh` (writes `backups/foodbridge-DATE.sql.gz`) |
| Daily backup at 2 am | `crontab -e`, add `0 2 * * * /home/ubuntu/foodbridge/deploy/backup.sh` |
| Restore a backup | `gunzip -c backups/FILE.sql.gz \| docker compose exec -T db psql -U foodbridge -d foodbridge` |

Copy backups off the server too, for example to S3 with `aws s3 cp backups/ s3://your-bucket/ --recursive`.
If the server is lost, the database goes with it.

## Optional: build the image once and push it (no building on the server)

Build on your Mac for the server's CPU type (`linux/arm64` for t4g, `linux/amd64` for t3), push to
Amazon ECR, and replace `build: .` with `image: <ecr-url>/foodbridge-app:latest` in `docker-compose.yml`:

```bash
docker buildx build --platform linux/arm64 -t <ecr-url>/foodbridge-app:latest --push .
```

## Later, as it grows

- Move the database to **Amazon RDS for PostgreSQL** (managed backups). Set `DATABASE_URL` to the RDS
  address, remove `DATABASE_SSL`, and delete the `db` service.
- Move food photos to **S3** instead of the database.
