-- ============================================================================
-- Vikiora Invites — Database Schema Specification (PostgreSQL / Neon)
-- Standard : db-schema-standard (m_, r_, t_, l_, e_ prefixes + 4-char acronyms)
-- Database : vikiora_invites | Schema: public | Engine: PostgreSQL 16+ (Neon)
-- ============================================================================
-- PostgreSQL Adaptations of db-schema-standard:
--   * BIGINT UNSIGNED AUTO_INCREMENT  -> BIGINT GENERATED ALWAYS AS IDENTITY
--   * TINYINT(1) UNSIGNED DEFAULT 0   -> SMALLINT NOT NULL DEFAULT 0 CHECK (col IN (0, 1))
--   * DECIMAL(19, 4)                  -> NUMERIC(19, 4) (exact SQL alias for DECIMAL(19, 4))
--   * DATETIME                        -> TIMESTAMPTZ
--   * Inline KEY / COMMENT            -> CREATE INDEX ix_* & COMMENT ON TABLE/COLUMN
-- ============================================================================


-- ============================================================================
-- 1. LOOKUP / REFERENCE TABLES (l_)
-- ============================================================================

-- 1.1 l_occasion (Acronym: locc)
CREATE TABLE IF NOT EXISTS l_occasion (
  id            BIGINT        GENERATED ALWAYS AS IDENTITY,
  code          VARCHAR(32)   NOT NULL,
  display_name  VARCHAR(80)   NOT NULL,
  is_couple     SMALLINT      NOT NULL DEFAULT 0,
  is_active     SMALLINT      NOT NULL DEFAULT 1,
  sort_order    INTEGER       NOT NULL DEFAULT 0,
  created_on    TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  CONSTRAINT uq_locc_code      UNIQUE (code),
  CONSTRAINT ck_locc_is_couple CHECK (is_couple IN (0, 1)),
  CONSTRAINT ck_locc_is_active CHECK (is_active IN (0, 1))
);

CREATE INDEX IF NOT EXISTS ix_locc_is_active ON l_occasion (is_active, sort_order);

COMMENT ON TABLE  l_occasion           IS 'Lookup table of supported celebration categories (replaces rigid ENUMs).';
COMMENT ON COLUMN l_occasion.code      IS 'Stable machine slug: wedding, birthday, anniversary, housewarming, engagement, celebration.';
COMMENT ON COLUMN l_occasion.is_couple IS '1 if occasion has two primary honorees (e.g. wedding, engagement, anniversary), else 0.';


-- 1.2 l_plan (Acronym: lpla)
CREATE TABLE IF NOT EXISTS l_plan (
  id                 BIGINT          GENERATED ALWAYS AS IDENTITY,
  code               VARCHAR(20)     NOT NULL,
  display_name       VARCHAR(60)     NOT NULL,
  price_amount       NUMERIC(19, 4)  NOT NULL DEFAULT 0.0000,
  currency_code      CHAR(3)         NOT NULL DEFAULT 'INR',
  max_guests         INTEGER         NOT NULL DEFAULT 5,
  max_photos         INTEGER         NOT NULL DEFAULT 0,
  auto_api_quota     INTEGER         NOT NULL DEFAULT 0,
  expiry_buffer_days INTEGER         NOT NULL DEFAULT 7,
  has_video          SMALLINT        NOT NULL DEFAULT 0,
  has_music          SMALLINT        NOT NULL DEFAULT 0,
  has_rsvp           SMALLINT        NOT NULL DEFAULT 0,
  is_active          SMALLINT        NOT NULL DEFAULT 1,
  created_on         TIMESTAMPTZ     NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  CONSTRAINT uq_lpla_code      UNIQUE (code),
  CONSTRAINT ck_lpla_price     CHECK (price_amount >= 0),
  CONSTRAINT ck_lpla_has_video CHECK (has_video IN (0, 1)),
  CONSTRAINT ck_lpla_has_music CHECK (has_music IN (0, 1)),
  CONSTRAINT ck_lpla_has_rsvp  CHECK (has_rsvp IN (0, 1)),
  CONSTRAINT ck_lpla_is_active CHECK (is_active IN (0, 1))
);

CREATE INDEX IF NOT EXISTS ix_lpla_is_active ON l_plan (is_active);

COMMENT ON TABLE  l_plan                    IS 'Lookup table of One-Time Event Pass tiers and feature quotas.';
COMMENT ON COLUMN l_plan.price_amount       IS 'One-time Event Pass price in currency units (DECIMAL 19,4; never FLOAT).';
COMMENT ON COLUMN l_plan.expiry_buffer_days IS 'Days after last_event_on before privacy-first auto-purge runs.';


-- ============================================================================
-- 2. MASTER / CORE TABLES (m_)
-- ============================================================================

-- 2.1 m_user (Acronym: muse)
CREATE TABLE IF NOT EXISTS m_user (
  id                  BIGINT        GENERATED ALWAYS AS IDENTITY,
  auth_user_id        VARCHAR(128)  NOT NULL,
  auth_provider       VARCHAR(24)   NOT NULL DEFAULT 'google',
  email_address       VARCHAR(150)  NOT NULL,
  has_verified_email  SMALLINT      NOT NULL DEFAULT 0,
  first_name          VARCHAR(60)   DEFAULT NULL,
  last_name           VARCHAR(60)   DEFAULT NULL,
  display_name        VARCHAR(120)  NOT NULL,
  mobile_no           VARCHAR(32)   DEFAULT NULL,
  avatar_url          VARCHAR(500)  DEFAULT NULL,
  country_code        CHAR(2)       NOT NULL DEFAULT 'IN',
  preferred_language  VARCHAR(16)   NOT NULL DEFAULT 'en',
  is_active           SMALLINT      NOT NULL DEFAULT 1,
  last_login_on       TIMESTAMPTZ   DEFAULT NULL,
  created_on          TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_on          TIMESTAMPTZ   DEFAULT NULL,
  created_by          BIGINT        DEFAULT NULL,

  PRIMARY KEY (id),
  CONSTRAINT uq_muse_auth_user_id  UNIQUE (auth_user_id),
  CONSTRAINT uq_muse_email_address UNIQUE (email_address),
  CONSTRAINT uq_muse_mobile_no     UNIQUE (mobile_no),
  CONSTRAINT ck_muse_provider      CHECK (auth_provider IN ('google', 'apple', 'email')),
  CONSTRAINT ck_muse_verified      CHECK (has_verified_email IN (0, 1)),
  CONSTRAINT ck_muse_is_active     CHECK (is_active IN (0, 1))
);

CREATE INDEX IF NOT EXISTS ix_muse_country_code ON m_user (country_code);
CREATE INDEX IF NOT EXISTS ix_muse_is_active    ON m_user (is_active);
CREATE INDEX IF NOT EXISTS ix_muse_created_on   ON m_user (created_on);

COMMENT ON TABLE  m_user               IS 'Master host account profile populated from Google/Apple Neon Auth; owns reusable contacts and multiple invitations.';
COMMENT ON COLUMN m_user.auth_user_id  IS 'External Neon Auth (neon_auth.user.id) subject identifier.';
COMMENT ON COLUMN m_user.mobile_no     IS 'Normalized E.164 WhatsApp/mobile number collected after social sign-in (Google/Apple do not provide mobile_no).';
COMMENT ON COLUMN m_user.country_code  IS 'ISO 3166-1 alpha-2 country code (e.g. IN, US, AE, FR).';


-- 2.2 m_guest_contact (Acronym: mguc)
CREATE TABLE IF NOT EXISTS m_guest_contact (
  id               BIGINT        GENERATED ALWAYS AS IDENTITY,
  user_id          BIGINT        NOT NULL,
  guest_name       VARCHAR(100)  NOT NULL,
  whatsapp_number  VARCHAR(32)   NOT NULL,
  default_group    VARCHAR(60)   DEFAULT NULL,
  default_note     VARCHAR(200)  DEFAULT NULL,
  is_active        SMALLINT      NOT NULL DEFAULT 1,
  created_on       TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_on       TIMESTAMPTZ   DEFAULT NULL,
  created_by       BIGINT        DEFAULT NULL,

  PRIMARY KEY (id),
  CONSTRAINT uq_mguc_user_whatsapp UNIQUE (user_id, whatsapp_number),
  CONSTRAINT fk_mguc_user_id       FOREIGN KEY (user_id) REFERENCES m_user (id) ON DELETE CASCADE,
  CONSTRAINT ck_mguc_is_active     CHECK (is_active IN (0, 1))
);

CREATE INDEX IF NOT EXISTS ix_mguc_user_id       ON m_guest_contact (user_id);
CREATE INDEX IF NOT EXISTS ix_mguc_user_group    ON m_guest_contact (user_id, default_group);
CREATE INDEX IF NOT EXISTS ix_mguc_is_active     ON m_guest_contact (user_id, is_active);
CREATE INDEX IF NOT EXISTS ix_mguc_created_on    ON m_guest_contact (created_on);

COMMENT ON TABLE  m_guest_contact                 IS 'Master reusable guest address book owned by m_user; persists across years even after individual invitations expire.';
COMMENT ON COLUMN m_guest_contact.whatsapp_number IS 'Normalized E.164 WhatsApp number (e.g. +919876543210); unique per user_id.';
COMMENT ON COLUMN m_guest_contact.default_group   IS 'Reusable side/group label (e.g. Groom Side, Bride Side, VIP, Family, Colleagues).';


-- 2.3 m_invitation (Acronym: minv)
CREATE TABLE IF NOT EXISTS m_invitation (
  id                           BIGINT        GENERATED ALWAYS AS IDENTITY,
  public_uid                   VARCHAR(32)   NOT NULL,
  user_id                      BIGINT        DEFAULT NULL,
  occasion_id                  BIGINT        NOT NULL,
  plan_id                      BIGINT        NOT NULL,
  slug                         VARCHAR(120)  NOT NULL,
  manage_key                   VARCHAR(64)   NOT NULL,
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
  is_active                    SMALLINT      NOT NULL DEFAULT 1,
  api_blasts_used              INTEGER       NOT NULL DEFAULT 0,
  paid_on                      TIMESTAMPTZ   DEFAULT NULL,
  consent_on                   TIMESTAMPTZ   DEFAULT NULL,
  created_on                   TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_on                   TIMESTAMPTZ   DEFAULT NULL,
  created_by                   BIGINT        DEFAULT NULL,

  PRIMARY KEY (id),
  CONSTRAINT uq_minv_public_uid  UNIQUE (public_uid),
  CONSTRAINT uq_minv_slug        UNIQUE (slug),
  CONSTRAINT uq_minv_manage_key  UNIQUE (manage_key),
  CONSTRAINT fk_minv_user_id     FOREIGN KEY (user_id)     REFERENCES m_user (id)     ON DELETE SET NULL,
  CONSTRAINT fk_minv_occasion_id FOREIGN KEY (occasion_id) REFERENCES l_occasion (id),
  CONSTRAINT fk_minv_plan_id     FOREIGN KEY (plan_id)     REFERENCES l_plan (id),
  CONSTRAINT ck_minv_is_expired  CHECK (is_expired IN (0, 1)),
  CONSTRAINT ck_minv_is_active   CHECK (is_active IN (0, 1)),
  CONSTRAINT ck_minv_api_blasts  CHECK (api_blasts_used >= 0)
);

CREATE INDEX IF NOT EXISTS ix_minv_user_id     ON m_invitation (user_id);
CREATE INDEX IF NOT EXISTS ix_minv_occasion_id ON m_invitation (occasion_id);
CREATE INDEX IF NOT EXISTS ix_minv_plan_id     ON m_invitation (plan_id);
CREATE INDEX IF NOT EXISTS ix_minv_expiry      ON m_invitation (is_expired, expires_on);
CREATE INDEX IF NOT EXISTS ix_minv_created_on  ON m_invitation (created_on);

COMMENT ON TABLE  m_invitation                             IS 'Master invitation record owned by m_user; retains non-sensitive event_title after privacy auto-purge so /invite/<slug> renders Celebration Concluded.';
COMMENT ON COLUMN m_invitation.public_uid                  IS 'Opaque public/S3 prefix ID (used for invites/{public_uid}/ media folder isolation).';
COMMENT ON COLUMN m_invitation.original_published_event_on IS 'Locked on paid publish to enforce the ±30-day reschedule anti-abuse window.';


-- ============================================================================
-- 3. RELATION / JUNCTION TABLES (r_)
-- ============================================================================

-- 3.1 r_invitation_guest (Acronym: ring)
CREATE TABLE IF NOT EXISTS r_invitation_guest (
  id                BIGINT        GENERATED ALWAYS AS IDENTITY,
  invitation_id     BIGINT        NOT NULL,
  guest_contact_id  BIGINT        DEFAULT NULL,
  guest_name        VARCHAR(100)  NOT NULL,
  whatsapp_number   VARCHAR(32)   DEFAULT NULL,
  side_group        VARCHAR(60)   DEFAULT NULL,
  custom_note       VARCHAR(200)  DEFAULT NULL,
  invite_code       VARCHAR(32)   NOT NULL,
  sent_on           TIMESTAMPTZ   DEFAULT NULL,
  sent_via          VARCHAR(20)   DEFAULT NULL,
  is_active         SMALLINT      NOT NULL DEFAULT 1,
  created_on        TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_on        TIMESTAMPTZ   DEFAULT NULL,
  created_by        BIGINT        DEFAULT NULL,

  PRIMARY KEY (id),
  CONSTRAINT uq_ring_invite_code       UNIQUE (invite_code),
  CONSTRAINT uq_ring_inv_contact       UNIQUE (invitation_id, guest_contact_id),
  CONSTRAINT fk_ring_invitation_id     FOREIGN KEY (invitation_id)    REFERENCES m_invitation (id)    ON DELETE CASCADE,
  CONSTRAINT fk_ring_guest_contact_id  FOREIGN KEY (guest_contact_id) REFERENCES m_guest_contact (id) ON DELETE SET NULL,
  CONSTRAINT ck_ring_sent_via          CHECK (sent_via IS NULL OR sent_via IN ('wa_me', 'vikiora_api')),
  CONSTRAINT ck_ring_is_active         CHECK (is_active IN (0, 1))
);

CREATE INDEX IF NOT EXISTS ix_ring_invitation_id    ON r_invitation_guest (invitation_id);
CREATE INDEX IF NOT EXISTS ix_ring_guest_contact_id ON r_invitation_guest (guest_contact_id);
CREATE INDEX IF NOT EXISTS ix_ring_inv_phone        ON r_invitation_guest (invitation_id, whatsapp_number);
CREATE INDEX IF NOT EXISTS ix_ring_sent_on          ON r_invitation_guest (invitation_id, sent_on);

COMMENT ON TABLE  r_invitation_guest                  IS 'Junction/snapshot table linking m_invitation to m_guest_contact; purged when invitation expires while m_guest_contact remains intact for future celebrations.';
COMMENT ON COLUMN r_invitation_guest.invite_code      IS 'Unique short tracking code embedded in personalized guest invite URLs.';
COMMENT ON COLUMN r_invitation_guest.guest_contact_id IS 'Optional FK to master address book (ON DELETE SET NULL preserves snapshot if contact is later edited/removed).';


-- ============================================================================
-- 4. TRANSACTION / LEDGER TABLES (t_)
-- ============================================================================

-- 4.1 t_rsvp (Acronym: trsv)
CREATE TABLE IF NOT EXISTS t_rsvp (
  id                   BIGINT        GENERATED ALWAYS AS IDENTITY,
  invitation_id        BIGINT        NOT NULL,
  invitation_guest_id  BIGINT        DEFAULT NULL,
  responder_name       VARCHAR(100)  NOT NULL,
  reply_status         VARCHAR(16)   NOT NULL,
  headcount            INTEGER       NOT NULL DEFAULT 1,
  guest_note           VARCHAR(500)  DEFAULT NULL,
  created_on           TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_on           TIMESTAMPTZ   DEFAULT NULL,

  PRIMARY KEY (id),
  CONSTRAINT fk_trsv_invitation_id       FOREIGN KEY (invitation_id)       REFERENCES m_invitation (id)       ON DELETE CASCADE,
  CONSTRAINT fk_trsv_invitation_guest_id FOREIGN KEY (invitation_guest_id) REFERENCES r_invitation_guest (id) ON DELETE CASCADE,
  CONSTRAINT ck_trsv_reply_status        CHECK (reply_status IN ('yes', 'no', 'maybe')),
  CONSTRAINT ck_trsv_headcount           CHECK (headcount >= 0 AND headcount <= 20)
);

CREATE INDEX IF NOT EXISTS ix_trsv_invitation_id       ON t_rsvp (invitation_id);
CREATE INDEX IF NOT EXISTS ix_trsv_invitation_guest_id ON t_rsvp (invitation_guest_id);
CREATE INDEX IF NOT EXISTS ix_trsv_reply_status        ON t_rsvp (invitation_id, reply_status);
CREATE INDEX IF NOT EXISTS ix_trsv_created_on          ON t_rsvp (created_on);

COMMENT ON TABLE  t_rsvp                     IS 'Guest RSVP response records for an invitation; auto-purged when the parent invitation expires.';
COMMENT ON COLUMN t_rsvp.invitation_guest_id IS 'Links to r_invitation_guest.id for invited guests, or NULL for open-link replies.';


-- 4.2 t_payment (Acronym: tpay)
CREATE TABLE IF NOT EXISTS t_payment (
  id                  BIGINT          GENERATED ALWAYS AS IDENTITY,
  invitation_id       BIGINT          NOT NULL,
  user_id             BIGINT          DEFAULT NULL,
  plan_id             BIGINT          NOT NULL,
  amount              NUMERIC(19, 4)  NOT NULL DEFAULT 0.0000,
  currency_code       CHAR(3)         NOT NULL DEFAULT 'INR',
  gateway_name        VARCHAR(32)     NOT NULL DEFAULT 'razorpay',
  gateway_order_id    VARCHAR(100)    DEFAULT NULL,
  gateway_payment_id  VARCHAR(100)    DEFAULT NULL,
  payment_status      VARCHAR(20)     NOT NULL DEFAULT 'created',
  created_on          TIMESTAMPTZ     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_on          TIMESTAMPTZ     DEFAULT NULL,
  created_by          BIGINT          DEFAULT NULL,

  PRIMARY KEY (id),
  CONSTRAINT uq_tpay_gateway_order UNIQUE (gateway_order_id),
  CONSTRAINT fk_tpay_invitation_id FOREIGN KEY (invitation_id) REFERENCES m_invitation (id) ON DELETE CASCADE,
  CONSTRAINT fk_tpay_user_id       FOREIGN KEY (user_id)       REFERENCES m_user (id)       ON DELETE SET NULL,
  CONSTRAINT fk_tpay_plan_id       FOREIGN KEY (plan_id)       REFERENCES l_plan (id),
  CONSTRAINT ck_tpay_amount        CHECK (amount >= 0),
  CONSTRAINT ck_tpay_status        CHECK (payment_status IN ('created', 'paid', 'failed', 'refunded'))
);

CREATE INDEX IF NOT EXISTS ix_tpay_invitation_id  ON t_payment (invitation_id);
CREATE INDEX IF NOT EXISTS ix_tpay_user_id        ON t_payment (user_id);
CREATE INDEX IF NOT EXISTS ix_tpay_plan_id        ON t_payment (plan_id);
CREATE INDEX IF NOT EXISTS ix_tpay_payment_status ON t_payment (payment_status);
CREATE INDEX IF NOT EXISTS ix_tpay_created_on     ON t_payment (created_on);

COMMENT ON TABLE  t_payment        IS 'Financial ledger of one-time Event Pass & WhatsApp API Add-On orders; retained for accounting and webhook idempotency.';
COMMENT ON COLUMN t_payment.amount IS 'Order amount in major currency units (DECIMAL 19,4; e.g. 699.0000 INR).';


-- ============================================================================
-- 5. EVENTS / AUDIT LOG TABLES (e_)
-- ============================================================================

-- 5.1 e_invitation_event (Acronym: eine)
CREATE TABLE IF NOT EXISTS e_invitation_event (
  id                   BIGINT        GENERATED ALWAYS AS IDENTITY,
  invitation_id        BIGINT        NOT NULL,
  invitation_guest_id  BIGINT        DEFAULT NULL,
  event_type           VARCHAR(24)   NOT NULL,
  channel_or_device    VARCHAR(64)   DEFAULT NULL,
  created_on           TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  CONSTRAINT fk_eine_invitation_id       FOREIGN KEY (invitation_id)       REFERENCES m_invitation (id)       ON DELETE CASCADE,
  CONSTRAINT fk_eine_invitation_guest_id FOREIGN KEY (invitation_guest_id) REFERENCES r_invitation_guest (id) ON DELETE CASCADE,
  CONSTRAINT ck_eine_event_type          CHECK (event_type IN ('opened', 'sent', 'video', 'calendar', 'map', 'rsvp'))
);

CREATE INDEX IF NOT EXISTS ix_eine_inv_type            ON e_invitation_event (invitation_id, event_type);
CREATE INDEX IF NOT EXISTS ix_eine_invitation_guest_id ON e_invitation_event (invitation_guest_id);
CREATE INDEX IF NOT EXISTS ix_eine_created_on          ON e_invitation_event (created_on);

COMMENT ON TABLE  e_invitation_event                   IS 'Append-only telemetry log for invitation opens, WhatsApp sends, calendar/map taps, and RSVPs; purged on invitation expiry.';
COMMENT ON COLUMN e_invitation_event.channel_or_device IS 'Device or delivery channel tag: phone, desktop, wa_me, vikiora_api.';


-- ============================================================================
-- 6. SEED DATA FOR LOOKUP TABLES (Idempotent)
-- ============================================================================
INSERT INTO l_occasion (code, display_name, is_couple, sort_order) VALUES
  ('wedding',      'Wedding',       1, 1),
  ('engagement',   'Engagement',    1, 2),
  ('birthday',     'Birthday',      0, 3),
  ('anniversary',  'Anniversary',   1, 4),
  ('housewarming', 'Housewarming',  0, 5),
  ('celebration',  'Celebration',   0, 6)
ON CONFLICT (code) DO NOTHING;

INSERT INTO l_plan (code, display_name, price_amount, currency_code, max_guests, max_photos, auto_api_quota, expiry_buffer_days, has_video, has_music, has_rsvp) VALUES
  ('free',     'Free Preview',  0.0000,    'INR',   5,  0,   0,  7, 0, 0, 0),
  ('silver',   'Silver Pass',   299.0000,  'INR', 100,  5,   0, 15, 0, 0, 1),
  ('gold',     'Gold Pass',     699.0000,  'INR', 300, 15, 100, 30, 0, 1, 1),
  ('platinum', 'Platinum Pass', 1499.0000, 'INR', 750, 30, 500, 45, 1, 1, 1)
ON CONFLICT (code) DO NOTHING;
