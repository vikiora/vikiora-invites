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
    max_headcount     INTEGER       NOT NULL DEFAULT 1,
    source            VARCHAR(16)   NOT NULL DEFAULT 'imported',
    is_unlisted       SMALLINT      NOT NULL DEFAULT 0,
    sent_on           TIMESTAMPTZ   DEFAULT NULL,
    sent_via          VARCHAR(20)   DEFAULT NULL,
    open_count        INTEGER       NOT NULL DEFAULT 0,
    opened_at         TIMESTAMPTZ   DEFAULT NULL,
    last_opened_on    TIMESTAMPTZ   DEFAULT NULL,
    reply_status      VARCHAR(16)   DEFAULT NULL,
    headcount         INTEGER       DEFAULT NULL,
    rsvp_events       JSONB         DEFAULT NULL,
    rsvp_note         VARCHAR(500)  DEFAULT NULL,
    rsvp_source       VARCHAR(20)   DEFAULT NULL,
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
    metadata_json         JSONB           DEFAULT NULL,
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
  `ALTER TABLE t_payment ADD COLUMN IF NOT EXISTS metadata_json JSONB DEFAULT NULL`,

  `CREATE TABLE IF NOT EXISTS m_invitation_media (
    id                BIGINT        GENERATED ALWAYS AS IDENTITY,
    invitation_id     BIGINT        NOT NULL,
    category          VARCHAR(24)   NOT NULL,
    serial_no         INTEGER       NOT NULL,
    std_filename      VARCHAR(80)   NOT NULL,
    orig_filename     VARCHAR(200)  NOT NULL,
    r2_key            VARCHAR(320)  NOT NULL,
    mime_type         VARCHAR(64)   NOT NULL,
    file_bytes        INTEGER       NOT NULL DEFAULT 0,
    sort_order        INTEGER       NOT NULL DEFAULT 0,
    r2_status         VARCHAR(24)   NOT NULL DEFAULT 'stored',
    r2_cleanup_on     TIMESTAMPTZ   DEFAULT NULL,
    r2_deleted_on     TIMESTAMPTZ   DEFAULT NULL,
    created_on        TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_on        TIMESTAMPTZ   DEFAULT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_mmed_inv_cat_serial UNIQUE (invitation_id, category, serial_no),
    CONSTRAINT uq_mmed_r2_key         UNIQUE (r2_key),
    CONSTRAINT fk_mmed_invitation_id  FOREIGN KEY (invitation_id) REFERENCES m_invitation (id) ON DELETE CASCADE,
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

const g = globalThis as unknown as {
  __db?: Promise<Client>;
  __schemaReady?: Promise<void>;
};

async function resolveEnv(key: string): Promise<string | undefined> {
  if (process.env[key]) return process.env[key];
  try {
    const mod = await import('@opennextjs/cloudflare');
    const ctx = mod.getCloudflareContext();
    const env = ctx?.env as Record<string, unknown> | undefined;
    const val = env?.[key];
    return typeof val === 'string' && val ? val : undefined;
  } catch {
    return undefined;
  }
}

const GUEST_MIGRATIONS = [
  `ALTER TABLE r_invitation_guest ADD COLUMN IF NOT EXISTS max_headcount INTEGER NOT NULL DEFAULT 1`,
  `ALTER TABLE r_invitation_guest ADD COLUMN IF NOT EXISTS source VARCHAR(16) NOT NULL DEFAULT 'imported'`,
  `ALTER TABLE r_invitation_guest ADD COLUMN IF NOT EXISTS opened_at TIMESTAMPTZ DEFAULT NULL`,
  `ALTER TABLE r_invitation_guest ADD COLUMN IF NOT EXISTS rsvp_events JSONB DEFAULT NULL`,
  `ALTER TABLE r_invitation_guest ADD COLUMN IF NOT EXISTS rsvp_source VARCHAR(20) DEFAULT NULL`,
];

async function ensureNeonSchema(url: string): Promise<void> {
  if (!g.__schemaReady) {
    g.__schemaReady = (async () => {
      const { neon } = await import('@neondatabase/serverless');
      const sql = neon(url);
      const check = await sql.query(
        `SELECT column_name FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'r_invitation_guest' AND column_name = 'rsvp_source'`,
      );
      if (check?.length) return;
      const directUrl = (await resolveEnv('DATABASE_URL_UNPOOLED')) || url;
      const ddlSql = directUrl === url ? sql : neon(directUrl);
      for (const stmt of SCHEMA) {
        await ddlSql.query(stmt);
      }
      for (const mig of GUEST_MIGRATIONS) {
        await ddlSql.query(mig);
      }
    })().catch((err) => {
      g.__schemaReady = undefined;
      throw err;
    });
  }
  return g.__schemaReady;
}

async function initLocalPglite(): Promise<Client> {
  const { PGlite } = await import('@electric-sql/pglite');
  const { mkdirSync } = await import('fs');
  const dir = process.env.PGLITE_DIR || './.data/pglite';
  mkdirSync(dir, { recursive: true });
  const db = new PGlite(dir);
  await db.waitReady;
  const client: Client = {
    query: async (s, p) => {
      const r = await db.query(s, p);
      return { rows: r.rows as Row[] };
    },
  };
  for (const stmt of SCHEMA) await client.query(stmt);
  return client;
}

export async function db(): Promise<Client> {
  const neonUrl = await resolveEnv('DATABASE_URL');
  if (neonUrl) {
    await ensureNeonSchema(neonUrl);
    const { neon } = await import('@neondatabase/serverless');
    const sql = neon(neonUrl);
    return {
      query: async (s, p = []) => {
        const rows = (await sql.query(s, p)) as Row[];
        return { rows: Array.isArray(rows) ? rows : [] };
      },
    };
  }
  if (!g.__db) {
    g.__db = initLocalPglite().catch((err) => {
      g.__db = undefined;
      throw err;
    });
  }
  return g.__db;
}

export async function q<T = Row>(sql: string, params: any[] = []): Promise<T[]> {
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

export type TokenGuestRow = {
  id: string;
  invitation_id: string;
  guest_name: string;
  side_group: string | null;
  custom_note: string | null;
  invite_code: string;
  max_headcount: number;
  source: string;
  is_unlisted: number;
  open_count: number;
  opened_at: string | null;
  last_opened_on: string | null;
  reply_status: 'yes' | 'no' | 'maybe' | null;
  headcount: number | null;
  rsvp_events: string[] | null;
  rsvp_note: string | null;
  rsvp_source: string | null;
  rsvp_on: string | null;
};

export const getGuestByToken = (token: string) =>
  one<TokenGuestRow>(
    `SELECT id, invitation_id, guest_name, side_group, custom_note, invite_code,
            COALESCE(max_headcount, 1) AS max_headcount,
            COALESCE(source, 'imported') AS source,
            is_unlisted, open_count, opened_at, last_opened_on,
            reply_status, headcount, rsvp_events, rsvp_note, rsvp_source, rsvp_on
       FROM r_invitation_guest
      WHERE invite_code = $1`,
    [token],
  );
