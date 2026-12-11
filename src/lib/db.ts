import "server-only";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";

/**
 * Tiny SQL layer that works in two places:
 *  - On your Mac (no DATABASE_URL): an embedded Postgres (PGlite) stored in ./.data
 *  - On Vercel (DATABASE_URL set): a real hosted Postgres (Neon / Supabase)
 * Every query uses $1, $2 ... placeholders, which both understand.
 */

type Row = Record<string, unknown>;
type Runner = (sql: string, params?: unknown[]) => Promise<Row[]>;

const globalForDb = globalThis as unknown as { __fbRunner?: Promise<Runner> };

async function createRunner(): Promise<Runner> {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) {
    const postgres = (await import("postgres")).default;
    // SSL is required for hosted databases (Neon, Supabase, RDS). Set DATABASE_SSL=disable for a
    // database on the same machine / Docker network, e.g. the Postgres container in docker-compose.
    const noSsl = process.env.DATABASE_SSL === "disable" || /localhost|127\.0\.0\.1/.test(url);
    const sql = postgres(url, {
      ssl: noSsl ? false : "require",
      max: 5,
      prepare: false, // works with connection poolers (Supabase / Neon)
    });
    return async (text, params = []) =>
      (await sql.unsafe(text, params as never[])) as unknown as Row[];
  }
  if (process.env.VERCEL || process.env.FOODBRIDGE_DOCKER) {
    throw new Error("DATABASE_URL is not set. Production needs a Postgres database (see README).");
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { mkdirSync } = await import("node:fs");
  mkdirSync("./.data", { recursive: true });
  const pg = new PGlite("./.data/pglite");
  await pg.waitReady;
  return async (text, params = []) => (await pg.query<Row>(text, params)).rows;
}

async function getRunner(): Promise<Runner> {
  if (!globalForDb.__fbRunner) {
    globalForDb.__fbRunner = (async () => {
      const run = await createRunner();
      await migrate(run);
      return run;
    })().catch((err) => {
      globalForDb.__fbRunner = undefined;
      throw err;
    });
  }
  return globalForDb.__fbRunner;
}

export async function query<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  const run = await getRunner();
  return (await run(sql, params)) as T[];
}

export async function queryOne<T = Row>(sql: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}

export const newId = () => randomUUID();

/* ------------------------------------------------------------------ */
/* Schema                                                              */
/* ------------------------------------------------------------------ */

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    role TEXT NOT NULL CHECK (role IN ('donor','receiver','admin')),
    org_name TEXT NOT NULL,
    org_type TEXT NOT NULL,
    contact_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    address TEXT NOT NULL,
    city TEXT NOT NULL,
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    reg_number TEXT,
    people_served INTEGER,
    status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending','approved','blocked')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS donations (
    id TEXT PRIMARY KEY,
    donor_id TEXT NOT NULL REFERENCES users(id),
    title TEXT NOT NULL,
    description TEXT,
    food_type TEXT NOT NULL CHECK (food_type IN ('veg','nonveg')),
    servings_total INTEGER NOT NULL CHECK (servings_total > 0),
    servings_left INTEGER NOT NULL CHECK (servings_left >= 0),
    photo TEXT,
    cooked_at TIMESTAMPTZ NOT NULL,
    best_before TIMESTAMPTZ NOT NULL,
    pickup_address TEXT NOT NULL,
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available','allocated','cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS food_requests (
    id TEXT PRIMARY KEY,
    receiver_id TEXT NOT NULL REFERENCES users(id),
    servings_needed INTEGER NOT NULL CHECK (servings_needed > 0),
    servings_committed INTEGER NOT NULL DEFAULT 0 CHECK (servings_committed >= 0),
    food_pref TEXT NOT NULL CHECK (food_pref IN ('veg','nonveg','any')),
    needed_by TIMESTAMPTZ NOT NULL,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','fulfilled','cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS deliveries (
    id TEXT PRIMARY KEY,
    donation_id TEXT NOT NULL REFERENCES donations(id),
    request_id TEXT NOT NULL REFERENCES food_requests(id),
    donor_id TEXT NOT NULL REFERENCES users(id),
    receiver_id TEXT NOT NULL REFERENCES users(id),
    servings INTEGER NOT NULL CHECK (servings > 0),
    mode TEXT NOT NULL CHECK (mode IN ('donor_drop','receiver_pickup')),
    status TEXT NOT NULL DEFAULT 'accepted'
      CHECK (status IN ('accepted','on_the_way','handed_over','confirmed','cancelled')),
    otp TEXT NOT NULL,
    received_servings INTEGER,
    receiver_note TEXT,
    flagged BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS delivery_events (
    id TEXT PRIMARY KEY,
    delivery_id TEXT NOT NULL REFERENCES deliveries(id),
    status TEXT NOT NULL,
    actor_id TEXT REFERENCES users(id),
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  // How the sign-up location was captured: 'gps' (live), 'adjusted' (live, then pin moved), 'manual'
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS location_source TEXT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS location_accuracy INTEGER`,
  `CREATE INDEX IF NOT EXISTS idx_donations_donor ON donations(donor_id)`,
  `CREATE INDEX IF NOT EXISTS idx_requests_receiver ON food_requests(receiver_id)`,
  `CREATE INDEX IF NOT EXISTS idx_deliveries_donor ON deliveries(donor_id)`,
  `CREATE INDEX IF NOT EXISTS idx_deliveries_receiver ON deliveries(receiver_id)`,
  `CREATE INDEX IF NOT EXISTS idx_events_delivery ON delivery_events(delivery_id)`,
];

async function migrate(run: Runner) {
  for (const stmt of SCHEMA) await run(stmt);
  await ensureAdmin(run);
  if (process.env.SEED_DEMO === "true") await seedDemo(run);
}

/** The admin account is created from environment variables, never via public sign-up. */
async function ensureAdmin(run: Runner) {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  const existing = await run(`SELECT id FROM users WHERE email = $1`, [email]);
  if (existing.length) return;
  await run(
    `INSERT INTO users (id, role, org_name, org_type, contact_name, email, phone, password_hash,
      address, city, lat, lng, status)
     VALUES ($1,'admin','FoodBridge','Admin','FoodBridge Admin',$2,'-',$3,'Bengaluru','Bengaluru',12.9716,77.5946,'approved')`,
    [randomUUID(), email, await bcrypt.hash(password, 10)],
  );
}

/**
 * Clearly-labelled SAMPLE organisations around Karnataka, for local demos only.
 * They are not real ashrams. Real receivers register themselves and are approved by the admin.
 */
async function seedDemo(run: Runner) {
  const already = await run(`SELECT id FROM users WHERE email LIKE '%@demo.foodbridge'`);
  if (already.length) return;
  const hash = await bcrypt.hash(process.env.DEMO_PASSWORD || "demo-pass-123", 10);

  const receivers: Array<[string, string, string, string, number, number, number]> = [
    ["Sample Seva Ashram (demo)", "Ashram", "Jayanagar, Bengaluru", "Bengaluru", 12.925, 77.5938, 60],
    ["Sample Little Stars Orphanage (demo)", "Orphanage", "Yelahanka, Bengaluru", "Bengaluru", 13.1007, 77.5963, 120],
    ["Sample Old-Age Home Mysuru (demo)", "Old-age home", "Kuvempunagar, Mysuru", "Mysuru", 12.2856, 76.6214, 45],
    ["Sample Annadana NGO Hubballi (demo)", "NGO", "Vidyanagar, Hubballi", "Hubballi", 15.3647, 75.124, 200],
    ["Sample Shelter Home Whitefield (demo)", "Shelter home", "Whitefield, Bengaluru", "Bengaluru", 12.9698, 77.75, 80],
  ];
  const now = Date.now();
  let i = 0;
  for (const [name, type, address, city, lat, lng, people] of receivers) {
    i++;
    const id = randomUUID();
    await run(
      `INSERT INTO users (id, role, org_name, org_type, contact_name, email, phone, password_hash,
        address, city, lat, lng, reg_number, people_served, status)
       VALUES ($1,'receiver',$2,$3,'Demo Contact',$4,'9000000000',$5,$6,$7,$8,$9,$10,$11,'approved')`,
      [id, name, type, `receiver${i}@demo.foodbridge`, hash, address, city, lat, lng, `DEMO-REG-${i}`, people],
    );
    const need = [40, 100, 30, 150, 60][i - 1];
    await run(
      `INSERT INTO food_requests (id, receiver_id, servings_needed, food_pref, needed_by, notes)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [randomUUID(), id, need, i % 2 ? "veg" : "any", new Date(now + (3 + i * 2) * 3600_000).toISOString(),
        "Sample request for the demo"],
    );
  }
  // One sample receiver still waiting for admin approval
  await run(
    `INSERT INTO users (id, role, org_name, org_type, contact_name, email, phone, password_hash,
      address, city, lat, lng, reg_number, people_served, status)
     VALUES ($1,'receiver','Sample New Ashram Mangaluru (demo)','Ashram','Demo Contact','receiver6@demo.foodbridge',
      '9000000000',$2,'Kadri, Mangaluru','Mangaluru',12.8854,74.8556,'DEMO-REG-6',50,'pending')`,
    [randomUUID(), hash],
  );
  await run(
    `INSERT INTO users (id, role, org_name, org_type, contact_name, email, phone, password_hash,
      address, city, lat, lng, status)
     VALUES ($1,'donor','Sample Grand Hotel (demo)','Hotel','Demo Manager','donor@demo.foodbridge','9000000001',$2,
      'MG Road, Bengaluru','Bengaluru',12.9756,77.6066,'approved')`,
    [randomUUID(), hash],
  );
}
