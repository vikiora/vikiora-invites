import type { GuestRow, InvitationRow } from './types';

type Row = Record<string, any>;
interface Client {
  query(sql: string, params?: any[]): Promise<{ rows: Row[] }>;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS invitations (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    manage_key TEXT UNIQUE NOT NULL,
    template TEXT NOT NULL,
    occasion TEXT NOT NULL,
    config JSONB NOT NULL,
    plan TEXT NOT NULL DEFAULT 'free',
    owner_name TEXT,
    owner_phone TEXT,
    event_at TIMESTAMPTZ,
    last_event_at TIMESTAMPTZ,
    original_published_event_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    expired_at TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    event_title TEXT,
    api_blasts_used INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    paid_at TIMESTAMPTZ,
    consent_at TIMESTAMPTZ
  )`,
  `ALTER TABLE invitations ADD COLUMN IF NOT EXISTS last_event_at TIMESTAMPTZ`,
  `ALTER TABLE invitations ADD COLUMN IF NOT EXISTS original_published_event_at TIMESTAMPTZ`,
  `ALTER TABLE invitations ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ`,
  `ALTER TABLE invitations ADD COLUMN IF NOT EXISTS expired_at TIMESTAMPTZ`,
  `ALTER TABLE invitations ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'ACTIVE'`,
  `ALTER TABLE invitations ADD COLUMN IF NOT EXISTS event_title TEXT`,
  `ALTER TABLE invitations ADD COLUMN IF NOT EXISTS api_blasts_used INT NOT NULL DEFAULT 0`,
  `CREATE TABLE IF NOT EXISTS guests (
    id TEXT PRIMARY KEY,
    invitation_id TEXT NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    relationship TEXT,
    phone TEXT,
    custom_note TEXT,
    sent_at TIMESTAMPTZ,
    sent_via TEXT,
    code TEXT UNIQUE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE guests ADD COLUMN IF NOT EXISTS custom_note TEXT`,
  `ALTER TABLE guests ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ`,
  `ALTER TABLE guests ADD COLUMN IF NOT EXISTS sent_via TEXT`,
  `CREATE INDEX IF NOT EXISTS guests_inv ON guests(invitation_id)`,
  `CREATE TABLE IF NOT EXISTS rsvps (
    id TEXT PRIMARY KEY,
    invitation_id TEXT NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
    guest_id TEXT REFERENCES guests(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    reply TEXT NOT NULL,
    people INT NOT NULL DEFAULT 1,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS rsvps_inv ON rsvps(invitation_id)`,
  `CREATE TABLE IF NOT EXISTS events (
    id BIGSERIAL PRIMARY KEY,
    invitation_id TEXT NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
    guest_id TEXT REFERENCES guests(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    ua TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS events_inv ON events(invitation_id, type)`,
  `CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    invitation_id TEXT NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
    plan TEXT NOT NULL,
    amount_paise INT NOT NULL,
    gateway_order_id TEXT,
    gateway_payment_id TEXT,
    status TEXT NOT NULL DEFAULT 'created',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS payments_order ON payments(gateway_order_id)`,
];

type D1PreparedStatement = {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = Row>(): Promise<{ results?: T[] }>;
};
type D1Database = {
  prepare(query: string): D1PreparedStatement;
};

async function getD1(): Promise<D1Database | null> {
  try {
    const mod = await import('@opennextjs/cloudflare');
    const ctx = mod.getCloudflareContext();
    const env = ctx?.env as { DB?: D1Database } | undefined;
    return env?.DB ?? null;
  } catch {
    return null;
  }
}

function toD1Sql(sql: string): string {
  return sql
    .replace(/\$(\d+)/g, '?$1')
    .replace(/\bnow\(\)/gi, "datetime('now')")
    .replace(/::jsonb\b/gi, '');
}

function toD1Param(v: unknown): unknown {
  if (v === undefined || v === null) return null;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'object') return JSON.stringify(v);
  return v;
}

function hydrateRow(row: Row): Row {
  if (row && typeof row.config === 'string') {
    try {
      return { ...row, config: JSON.parse(row.config) };
    } catch {
      return row;
    }
  }
  return row;
}

const g = globalThis as unknown as { __db?: Promise<Client> };

function pgSslOption(url: string) {
  if (
    process.env.PGSSL === 'require' ||
    /sslmode=(require|verify-full|verify-ca)/i.test(url) ||
    /\.neon\.tech\b/i.test(url)
  ) {
    return { rejectUnauthorized: false };
  }
  return undefined;
}

async function init(): Promise<Client> {
  let client: Client;
  if (process.env.DATABASE_URL) {
    const { Pool, Client: PgClient } = await import('pg');
    const pooledUrl = process.env.DATABASE_URL;
    const pool = new Pool({
      connectionString: pooledUrl,
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
      ssl: pgSslOption(pooledUrl),
    });
    client = { query: (s, p) => pool.query(s, p) as unknown as Promise<{ rows: Row[] }> };

    // Neon best practice: run DDL / schema setup over direct (unpooled) connection when available
    const directUrl = process.env.DATABASE_URL_UNPOOLED;
    if (directUrl) {
      const ddl = new PgClient({
        connectionString: directUrl,
        connectionTimeoutMillis: 10_000,
        ssl: pgSslOption(directUrl),
      });
      await ddl.connect();
      try {
        for (const stmt of SCHEMA) await ddl.query(stmt);
      } finally {
        await ddl.end();
      }
      return client;
    }
  } else {
    // Local testing: a Postgres that runs inside the app and saves to ./.data/pglite
    const { PGlite } = await import('@electric-sql/pglite');
    const { mkdirSync } = await import('fs');
    const dir = process.env.PGLITE_DIR || './.data/pglite';
    mkdirSync(dir, { recursive: true });
    const db = new PGlite(dir);
    await db.waitReady;
    client = {
      query: async (s, p) => {
        const r = await db.query(s, p);
        return { rows: r.rows as Row[] };
      },
    };
  }
  for (const stmt of SCHEMA) await client.query(stmt);
  return client;
}

export function db(): Promise<Client> {
  if (!g.__db) g.__db = init();
  return g.__db;
}

export async function q<T = Row>(sql: string, params: any[] = []): Promise<T[]> {
  const d1 = await getD1();
  if (d1) {
    const stmt = d1.prepare(toD1Sql(sql));
    const bound = params.length ? stmt.bind(...params.map(toD1Param)) : stmt;
    const res = await bound.all<Row>();
    return (res.results ?? []).map(hydrateRow) as T[];
  }
  const c = await db();
  return (await c.query(sql, params)).rows as T[];
}

export async function one<T = Row>(sql: string, params: any[] = []): Promise<T | null> {
  const rows = await q<T>(sql, params);
  return rows[0] ?? null;
}

export const getInvitationBySlug = (slug: string) =>
  one<InvitationRow>('SELECT * FROM invitations WHERE slug=$1', [slug]);
export const getInvitationByKey = (key: string) =>
  one<InvitationRow>('SELECT * FROM invitations WHERE manage_key=$1', [key]);
export const getGuestByCode = (invitationId: string, code: string) =>
  one<GuestRow>('SELECT * FROM guests WHERE invitation_id=$1 AND code=$2', [invitationId, code]);
