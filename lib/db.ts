import type { GuestRow, InvitationRow } from './types';

type Row = Record<string, any>;
interface Client {
  query(sql: string, params?: any[]): Promise<{ rows: Row[] }>;
}

/**
 * Vikiora Invites — Lean 5-Table PostgreSQL Schema (Neon Free-Tier Optimized):
 *   1. m_user             (muse) — Signed-in host profile
 *   2. m_guest_contact    (mguc) — Reusable master guest address book
 *   3. m_invitation       (minv) — Master invitation record & view_count
 *   4. r_invitation_guest (ring) — Per-invite guest, delivery, opens & RSVP
 *   5. t_payment          (tpay) — Payment controller with GUID ref & amounts
 */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS m_user (
    id                  BIGINT        GENERATED ALWAYS AS IDENTITY,
    auth_user_id        VARCHAR(128)  NOT NULL,
    auth_provider       VARCHAR(24)   NOT NULL DEFAULT 'email',
    email_address       VARCHAR(150)  DEFAULT NULL,
    has_verified_email  SMALLINT      NOT NULL DEFAULT 0,
    display_name        VARCHAR(120)  NOT NULL,
    mobile_no           VARCHAR(32)   DEFAULT NULL,
    password_hash       VARCHAR(255)  DEFAULT NULL,
    avatar_url          VARCHAR(500)  DEFAULT NULL,
    country_code        CHAR(2)       NOT NULL DEFAULT 'IN',
    preferred_language  VARCHAR(16)   NOT NULL DEFAULT 'en',
    is_active           SMALLINT      NOT NULL DEFAULT 1,
    last_login_on       TIMESTAMPTZ   DEFAULT NULL,
    created_on          TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_on          TIMESTAMPTZ   DEFAULT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_muse_auth_user_id  UNIQUE (auth_user_id),
    CONSTRAINT uq_muse_email_address UNIQUE (email_address),
    CONSTRAINT uq_muse_mobile_no     UNIQUE (mobile_no),
    CONSTRAINT ck_muse_provider      CHECK (auth_provider IN ('google', 'apple', 'email', 'mobile')),
    CONSTRAINT ck_muse_contact       CHECK (email_address IS NOT NULL OR mobile_no IS NOT NULL),
    CONSTRAINT ck_muse_verified      CHECK (has_verified_email IN (0, 1)),
    CONSTRAINT ck_muse_is_active     CHECK (is_active IN (0, 1))
  )`,
  `CREATE INDEX IF NOT EXISTS ix_muse_country_code ON m_user (country_code)`,
  `CREATE INDEX IF NOT EXISTS ix_muse_is_active    ON m_user (is_active)`,
  `CREATE INDEX IF NOT EXISTS ix_muse_created_on   ON m_user (created_on)`,

  `CREATE TABLE IF NOT EXISTS m_guest_contact (
    id               BIGINT        GENERATED ALWAYS AS IDENTITY,
    user_id          BIGINT        NOT NULL,
    guest_name       VARCHAR(100)  NOT NULL,
    whatsapp_number  VARCHAR(32)   NOT NULL,
    default_group    VARCHAR(60)   DEFAULT NULL,
    default_note     VARCHAR(200)  DEFAULT NULL,
    is_active        SMALLINT      NOT NULL DEFAULT 1,
    created_on       TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_on       TIMESTAMPTZ   DEFAULT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_mguc_user_whatsapp UNIQUE (user_id, whatsapp_number),
    CONSTRAINT fk_mguc_user_id       FOREIGN KEY (user_id) REFERENCES m_user (id) ON DELETE CASCADE,
    CONSTRAINT ck_mguc_is_active     CHECK (is_active IN (0, 1))
  )`,
  `CREATE INDEX IF NOT EXISTS ix_mguc_user_id    ON m_guest_contact (user_id)`,
  `CREATE INDEX IF NOT EXISTS ix_mguc_user_group ON m_guest_contact (user_id, default_group)`,
  `CREATE INDEX IF NOT EXISTS ix_mguc_is_active  ON m_guest_contact (user_id, is_active)`,

  `CREATE TABLE IF NOT EXISTS m_invitation (
    id                           BIGINT        GENERATED ALWAYS AS IDENTITY,
    public_uid                   VARCHAR(32)   NOT NULL,
    user_id                      BIGINT        DEFAULT NULL,
    slug                         VARCHAR(120)  NOT NULL,
    manage_key                   VARCHAR(64)   NOT NULL,
    occasion                     VARCHAR(32)   NOT NULL,
    plan                         VARCHAR(20)   NOT NULL DEFAULT 'free',
    template_code                VARCHAR(80)   NOT NULL,
    country_code                 CHAR(2)       NOT NULL DEFAULT 'IN',
    language_code                VARCHAR(16)   NOT NULL DEFAULT 'en',
    config_json                  JSONB         NOT NULL,
    event_title                  VARCHAR(200)  DEFAULT NULL,
    owner_name                   VARCHAR(120)  DEFAULT NULL,
    owner_phone                  VARCHAR(32)   DEFAULT NULL,
    event_on                     TIMESTAMPTZ   DEFAULT NULL,
    last_event_on                TIMESTAMPTZ   DEFAULT NULL,
    original_published_event_on  TIMESTAMPTZ   DEFAULT NULL,
    expires_on                   TIMESTAMPTZ   DEFAULT NULL,
    expired_on                   TIMESTAMPTZ   DEFAULT NULL,
    is_expired                   SMALLINT      NOT NULL DEFAULT 0,
    view_count                   INTEGER       NOT NULL DEFAULT 0,
    api_blasts_used              INTEGER       NOT NULL DEFAULT 0,
    paid_on                      TIMESTAMPTZ   DEFAULT NULL,
    consent_on                   TIMESTAMPTZ   DEFAULT NULL,
    created_on                   TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_on                   TIMESTAMPTZ   DEFAULT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_minv_public_uid UNIQUE (public_uid),
    CONSTRAINT uq_minv_slug       UNIQUE (slug),
    CONSTRAINT uq_minv_manage_key UNIQUE (manage_key),
    CONSTRAINT fk_minv_user_id    FOREIGN KEY (user_id) REFERENCES m_user (id) ON DELETE SET NULL,
    CONSTRAINT ck_minv_occasion   CHECK (occasion IN ('wedding', 'birthday', 'anniversary', 'housewarming', 'engagement', 'celebration')),
    CONSTRAINT ck_minv_plan       CHECK (plan IN ('free', 'silver', 'gold', 'platinum')),
    CONSTRAINT ck_minv_is_expired CHECK (is_expired IN (0, 1)),
    CONSTRAINT ck_minv_counters   CHECK (view_count >= 0 AND api_blasts_used >= 0)
  )`,
  `CREATE INDEX IF NOT EXISTS ix_minv_user_id    ON m_invitation (user_id)`,
  `CREATE INDEX IF NOT EXISTS ix_minv_expiry     ON m_invitation (is_expired, expires_on)`,
  `CREATE INDEX IF NOT EXISTS ix_minv_created_on ON m_invitation (created_on)`,

  `CREATE TABLE IF NOT EXISTS r_invitation_guest (
    id                BIGINT        GENERATED ALWAYS AS IDENTITY,
    invitation_id     BIGINT        NOT NULL,
    guest_contact_id  BIGINT        DEFAULT NULL,
    guest_name        VARCHAR(100)  NOT NULL,
    whatsapp_number   VARCHAR(32)   DEFAULT NULL,
    side_group        VARCHAR(60)   DEFAULT NULL,
    custom_note       VARCHAR(200)  DEFAULT NULL,
    invite_code       VARCHAR(32)   DEFAULT NULL,
    is_unlisted       SMALLINT      NOT NULL DEFAULT 0,
    sent_on           TIMESTAMPTZ   DEFAULT NULL,
    sent_via          VARCHAR(20)   DEFAULT NULL,
    open_count        INTEGER       NOT NULL DEFAULT 0,
    last_opened_on    TIMESTAMPTZ   DEFAULT NULL,
    reply_status      VARCHAR(16)   DEFAULT NULL,
    headcount         INTEGER       DEFAULT NULL,
    rsvp_note         VARCHAR(500)  DEFAULT NULL,
    rsvp_on           TIMESTAMPTZ   DEFAULT NULL,
    created_on        TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_on        TIMESTAMPTZ   DEFAULT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_ring_invite_code      UNIQUE (invite_code),
    CONSTRAINT uq_ring_inv_contact      UNIQUE (invitation_id, guest_contact_id),
    CONSTRAINT fk_ring_invitation_id    FOREIGN KEY (invitation_id)    REFERENCES m_invitation (id)    ON DELETE CASCADE,
    CONSTRAINT fk_ring_guest_contact_id FOREIGN KEY (guest_contact_id) REFERENCES m_guest_contact (id) ON DELETE SET NULL,
    CONSTRAINT ck_ring_is_unlisted      CHECK (is_unlisted IN (0, 1)),
    CONSTRAINT ck_ring_sent_via         CHECK (sent_via IS NULL OR sent_via IN ('wa_me', 'vikiora_api')),
    CONSTRAINT ck_ring_reply_status     CHECK (reply_status IS NULL OR reply_status IN ('yes', 'no', 'maybe')),
    CONSTRAINT ck_ring_open_count       CHECK (open_count >= 0),
    CONSTRAINT ck_ring_headcount        CHECK (headcount IS NULL OR (headcount >= 0 AND headcount <= 20))
  )`,
  `CREATE INDEX IF NOT EXISTS ix_ring_invitation_id    ON r_invitation_guest (invitation_id)`,
  `CREATE INDEX IF NOT EXISTS ix_ring_guest_contact_id ON r_invitation_guest (guest_contact_id)`,
  `CREATE INDEX IF NOT EXISTS ix_ring_inv_phone        ON r_invitation_guest (invitation_id, whatsapp_number)`,
  `CREATE INDEX IF NOT EXISTS ix_ring_inv_reply        ON r_invitation_guest (invitation_id, reply_status)`,

  `CREATE TABLE IF NOT EXISTS t_payment (
    id                    BIGINT          GENERATED ALWAYS AS IDENTITY,
    user_id               BIGINT          DEFAULT NULL,
    invitation_id         BIGINT          NOT NULL,
    guid                  CHAR(36)        NOT NULL,
    plan                  VARCHAR(20)     NOT NULL,
    payment_provider      VARCHAR(32)     NOT NULL DEFAULT 'razorpay',
    transaction_type      VARCHAR(24)     NOT NULL DEFAULT 'pass_purchase',
    payment_status        VARCHAR(24)     NOT NULL DEFAULT 'pending',
    amount                NUMERIC(10, 2)  NOT NULL DEFAULT 0.00,
    received_amount       NUMERIC(10, 2)  NOT NULL DEFAULT 0.00,
    currency_code         CHAR(3)         NOT NULL DEFAULT 'INR',
    payment_provider_ref  VARCHAR(256)    DEFAULT NULL,
    refund_ref            VARCHAR(64)     DEFAULT NULL,
    error_code            VARCHAR(32)     DEFAULT NULL,
    attempts              SMALLINT        NOT NULL DEFAULT 1,
    created_by            BIGINT          DEFAULT NULL,
    created_on            TIMESTAMPTZ     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_on            TIMESTAMPTZ     DEFAULT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_tpay_guid         UNIQUE (guid),
    CONSTRAINT uq_tpay_provider_ref UNIQUE (payment_provider_ref),
    CONSTRAINT fk_tpay_user_id      FOREIGN KEY (user_id)       REFERENCES m_user (id)       ON DELETE SET NULL,
    CONSTRAINT fk_tpay_invitation   FOREIGN KEY (invitation_id) REFERENCES m_invitation (id) ON DELETE CASCADE,
    CONSTRAINT ck_tpay_plan         CHECK (plan IN ('silver', 'gold', 'platinum')),
    CONSTRAINT ck_tpay_provider     CHECK (payment_provider IN ('razorpay', 'mock', 'manual')),
    CONSTRAINT ck_tpay_tx_type      CHECK (transaction_type IN ('pass_purchase', 'pass_upgrade', 'addon_pack', 'refund')),
    CONSTRAINT ck_tpay_status       CHECK (payment_status IN ('pending', 'approved', 'failed', 'refunded', 'cancelled')),
    CONSTRAINT ck_tpay_amounts      CHECK (amount >= 0 AND received_amount >= 0)
  )`,
  `CREATE INDEX IF NOT EXISTS ix_tpay_user_id       ON t_payment (user_id)`,
  `CREATE INDEX IF NOT EXISTS ix_tpay_invitation_id ON t_payment (invitation_id)`,
  `CREATE INDEX IF NOT EXISTS ix_tpay_status        ON t_payment (payment_status)`,
  `CREATE INDEX IF NOT EXISTS ix_tpay_created_on    ON t_payment (created_on)`,

  `CREATE TABLE IF NOT EXISTS m_invitation_media (
    id                BIGINT        GENERATED ALWAYS AS IDENTITY,
    invitation_id     BIGINT        NOT NULL,
    user_id           BIGINT        DEFAULT NULL,
    media_type        VARCHAR(16)   NOT NULL DEFAULT 'photo',
    category          VARCHAR(24)   NOT NULL,
    serial_no         INTEGER       NOT NULL,
    std_filename      VARCHAR(80)   NOT NULL,
    orig_filename     VARCHAR(200)  NOT NULL,
    mime_type         VARCHAR(64)   NOT NULL,
    file_size_bytes   INTEGER       NOT NULL DEFAULT 0,
    r2_object_key     VARCHAR(320)  NOT NULL,
    public_url        VARCHAR(500)  NOT NULL,
    r2_status         VARCHAR(24)   NOT NULL DEFAULT 'stored',
    sort_order        INTEGER       NOT NULL DEFAULT 0,
    r2_cleanup_on     TIMESTAMPTZ   DEFAULT NULL,
    r2_deleted_on     TIMESTAMPTZ   DEFAULT NULL,
    created_on        TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_on        TIMESTAMPTZ   DEFAULT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_mmed_inv_cat_serial UNIQUE (invitation_id, category, serial_no),
    CONSTRAINT uq_mmed_r2_key         UNIQUE (r2_object_key),
    CONSTRAINT fk_mmed_invitation_id  FOREIGN KEY (invitation_id) REFERENCES m_invitation (id) ON DELETE CASCADE,
    CONSTRAINT fk_mmed_user_id        FOREIGN KEY (user_id)       REFERENCES m_user (id)       ON DELETE SET NULL,
    CONSTRAINT ck_mmed_media_type     CHECK (media_type IN ('photo', 'video')),
    CONSTRAINT ck_mmed_category       CHECK (category IN ('bride', 'groom', 'bride_parents', 'groom_parents', 'couple', 'family', 'video')),
    CONSTRAINT ck_mmed_r2_status      CHECK (r2_status IN ('pending', 'uploading', 'stored', 'failed', 'deleted')),
    CONSTRAINT ck_mmed_serial_no      CHECK (serial_no > 0)
  )`,
  `CREATE INDEX IF NOT EXISTS ix_mmed_invitation_id ON m_invitation_media (invitation_id)`,
  `CREATE INDEX IF NOT EXISTS ix_mmed_inv_category  ON m_invitation_media (invitation_id, category, sort_order)`,
  `CREATE INDEX IF NOT EXISTS ix_mmed_r2_cleanup    ON m_invitation_media (r2_status, r2_cleanup_on)`,

  `CREATE TABLE IF NOT EXISTS r_scene_media (
    id              BIGINT        GENERATED ALWAYS AS IDENTITY,
    invitation_id   BIGINT        NOT NULL,
    media_id        BIGINT        NOT NULL,
    scene_id        VARCHAR(48)   NOT NULL,
    slot_id         VARCHAR(48)   NOT NULL,
    focal_x         SMALLINT      NOT NULL DEFAULT 50,
    focal_y         SMALLINT      NOT NULL DEFAULT 50,
    zoom_pct        SMALLINT      NOT NULL DEFAULT 100,
    sort_order      INTEGER       NOT NULL DEFAULT 0,
    created_on      TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_on      TIMESTAMPTZ   DEFAULT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_rsme_inv_slot_media UNIQUE (invitation_id, slot_id, media_id),
    CONSTRAINT fk_rsme_invitation_id  FOREIGN KEY (invitation_id) REFERENCES m_invitation (id)       ON DELETE CASCADE,
    CONSTRAINT fk_rsme_media_id       FOREIGN KEY (media_id)      REFERENCES m_invitation_media (id) ON DELETE CASCADE,
    CONSTRAINT ck_rsme_focal          CHECK (focal_x BETWEEN 0 AND 100 AND focal_y BETWEEN 0 AND 100),
    CONSTRAINT ck_rsme_zoom           CHECK (zoom_pct BETWEEN 100 AND 200)
  )`,
  `CREATE INDEX IF NOT EXISTS ix_rsme_invitation_id ON r_scene_media (invitation_id, scene_id, sort_order)`,
  `CREATE INDEX IF NOT EXISTS ix_rsme_media_id      ON r_scene_media (media_id)`,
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
    .replace(/\bCURRENT_TIMESTAMP\b/gi, "datetime('now')")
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
  if (!row) return row;
  const out = { ...row };
  if (typeof out.config === 'string') {
    try { out.config = JSON.parse(out.config); } catch { /* ignore */ }
  }
  if (typeof out.config_json === 'string') {
    try { out.config_json = JSON.parse(out.config_json); } catch { /* ignore */ }
  }
  return out;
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
      connectionTimeoutMillis: 25_000,
      ssl: pgSslOption(pooledUrl),
    });
    client = { query: (s, p) => pool.query(s, p) as unknown as Promise<{ rows: Row[] }> };

    const directUrl = process.env.DATABASE_URL_UNPOOLED;
    if (directUrl) {
      const ddl = new PgClient({
        connectionString: directUrl,
        connectionTimeoutMillis: 25_000,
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
  if (!g.__db) {
    g.__db = init().catch((err) => {
      g.__db = undefined;
      throw err;
    });
  }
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
  return (await c.query(sql, params)).rows.map(hydrateRow) as T[];
}

export async function one<T = Row>(sql: string, params: any[] = []): Promise<T | null> {
  const rows = await q<T>(sql, params);
  return rows[0] ?? null;
}

export const INVITATION_SELECT = `
  SELECT
    id,
    public_uid,
    user_id,
    slug,
    manage_key,
    template_code AS template,
    occasion,
    config_json AS config,
    plan,
    CASE WHEN is_expired = 1 THEN 'EXPIRED' ELSE 'ACTIVE' END AS status,
    event_title,
    owner_name,
    owner_phone,
    event_on AS event_at,
    last_event_on AS last_event_at,
    original_published_event_on AS original_published_event_at,
    expires_on AS expires_at,
    expired_on AS expired_at,
    view_count,
    api_blasts_used,
    created_on AS created_at,
    paid_on AS paid_at,
    consent_on AS consent_at
  FROM m_invitation
`;

export const getInvitationBySlug = (slug: string) =>
  one<InvitationRow>(`${INVITATION_SELECT} WHERE slug = $1`, [slug]);

export const getInvitationByKey = (key: string) =>
  one<InvitationRow>(`${INVITATION_SELECT} WHERE manage_key = $1`, [key]);

export const getInvitationById = (invId: string | number) =>
  one<InvitationRow>(`${INVITATION_SELECT} WHERE id = $1`, [invId]);

export const getGuestByCode = (invitationId: string | number, code: string) =>
  one<GuestRow>(
    `SELECT id, invitation_id, guest_contact_id, guest_name AS name, side_group AS relationship,
            whatsapp_number AS phone, custom_note, invite_code AS code,
            sent_on AS sent_at, sent_via, created_on AS created_at
       FROM r_invitation_guest
      WHERE invitation_id = $1 AND invite_code = $2`,
    [invitationId, code],
  );

export const getGuestById = (invitationId: string | number, guestId: string | number) => {
  if (!/^\d+$/.test(String(guestId))) return Promise.resolve(null);
  return one<GuestRow>(
    `SELECT id, invitation_id, guest_contact_id, guest_name AS name, side_group AS relationship,
            whatsapp_number AS phone, custom_note, invite_code AS code,
            sent_on AS sent_at, sent_via, created_on AS created_at
       FROM r_invitation_guest
      WHERE invitation_id = $1 AND id = $2`,
    [invitationId, guestId],
  );
};
