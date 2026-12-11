# FoodBridge

Connects food donors (hotels, restaurants, convention halls, caterers, venues) with receivers
(NGOs, ashrams, orphanages, old-age homes, shelters) across Karnataka, and tracks every delivery.

## What's in Phase 1

| Who | Pages |
|---|---|
| Public | Home page, Sign up (Donor / Receiver, with "Other" type), Log in |
| Donor | Dashboard · Post food (photo, servings, veg/non-veg, cooked / best-before, pickup pin) · Ranked receiver list with map · Send all or part of the food · Delivery tracking |
| Receiver | Dashboard · Request food (servings, preference, needed-by) · Incoming food with handover code · Confirm received quantity |
| Admin (CEO) | Private control room: totals (donated / sent / received / gap), approve or reject receivers, block users, flagged deliveries, 14-day chart, map of all users, per-donor and per-receiver tables |

**Matching.** Receivers are ranked by fairness (35%: who got less in the last 24 h), distance (25%),
size fit (20%) and urgency (20%). Part deliveries are allowed, so 45 servings can go to a request for 100
and the rest stays open for other donors.

**Anti-malpractice.** Receivers must be approved by the admin. Each delivery has a 4-digit handover code
that only the receiver sees, and the donor must enter it. The receiver then confirms the quantity, and any
shortfall is flagged on the admin dashboard. Every step is logged with a time.

**Coming next (Phase 2):** live GPS tracking of the carrier on the map, location check at drop-off and
photo proof at delivery. **Phase 3:** volunteer drivers, SMS/WhatsApp alerts.

## Run on your Mac

```bash
npm install
npm run dev
```

Open http://localhost:3000. Settings are in `.env.local` (not committed):

- `ADMIN_EMAIL` / `ADMIN_PASSWORD`: your admin login, created on first start.
- `SEED_DEMO=true` loads sample organisations, all clearly named "(demo)" with emails ending
  in `@demo.foodbridge` and the password in `DEMO_PASSWORD`. They are **not real ashrams**.
- Without `DATABASE_URL`, data is stored in an embedded database in `./.data` (delete the folder to start fresh).

## Deploy with Docker (AWS EC2 or any server)

`docker compose up -d --build` runs the app, Postgres and Caddy (automatic HTTPS) together.
Step-by-step EC2 guide: [deploy/AWS-EC2.md](deploy/AWS-EC2.md). Settings template: `.env.docker.example`.

## Deploy to Vercel

1. Push this folder to a GitHub repository and import it in Vercel (or run `npx vercel`).
2. In the Vercel project, open **Storage** and add a Postgres database (Neon), or create a Supabase project.
   Make sure `DATABASE_URL` (or `POSTGRES_URL`) is set for the project.
3. In **Settings → Environment Variables** add:
   - `SESSION_SECRET`: output of `openssl rand -hex 32`
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD` (use a strong password)
   - `SEED_DEMO=false`
4. Deploy. Tables and the admin account are created automatically on the first request.

Food photos are resized in the browser (max 1000 px) and stored in the database. For high volumes,
move them to Vercel Blob or Supabase Storage later.

## Tech

Next.js 16 (App Router, Server Actions) · Tailwind CSS 4 · Postgres (PGlite locally) · Leaflet + OpenStreetMap ·
JWT session cookie (jose) · bcrypt passwords.
