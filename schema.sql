-- ============================================================================
-- Vikiora Invites — Lean 5-Table PostgreSQL Schema (Neon Free-Tier Optimized)
-- Standard : db-schema-standard (m_, r_, t_ prefixes + 4-char acronyms)
-- Database : vikiora_invites | Schema: public | Engine: PostgreSQL 16+ (Neon)
-- ============================================================================
-- Tables (5 total — zero lookup tables, zero high-volume event-log bloat):
--   1. m_user             (muse) — Signed-in host profile (Google/Apple auth)
--   2. m_guest_contact    (mguc) — Reusable master guest address book (survives expiry)
--   3. m_invitation       (minv) — Master invitation record, config JSONB & expiry
--   4. r_invitation_guest (ring) — Per-invite guest snapshot, delivery, opens & RSVP
--   5. t_payment          (tpay) — Payment controller (GUID ref, amounts, errors)
-- ============================================================================


-- ============================================================================
-- 1. m_user (Acronym: muse)
-- ============================================================================
CREATE TABLE IF NOT EXISTS m_user (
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
);

CREATE INDEX IF NOT EXISTS ix_muse_country_code ON m_user (country_code);
CREATE INDEX IF NOT EXISTS ix_muse_is_active    ON m_user (is_active);
CREATE INDEX IF NOT EXISTS ix_muse_created_on   ON m_user (created_on);

COMMENT ON TABLE  m_user              IS 'Master host profile created on Google/Apple sign-in; owns reusable contacts and multiple invitations.';
COMMENT ON COLUMN m_user.auth_user_id IS 'External auth subject ID (Neon Auth / OAuth sub).';
COMMENT ON COLUMN m_user.mobile_no    IS 'Normalized E.164 WhatsApp/mobile number collected after social sign-in.';


-- ============================================================================
-- 2. m_guest_contact (Acronym: mguc)
-- ============================================================================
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

  PRIMARY KEY (id),
  CONSTRAINT uq_mguc_user_whatsapp UNIQUE (user_id, whatsapp_number),
  CONSTRAINT fk_mguc_user_id       FOREIGN KEY (user_id) REFERENCES m_user (id) ON DELETE CASCADE,
  CONSTRAINT ck_mguc_is_active     CHECK (is_active IN (0, 1))
);

CREATE INDEX IF NOT EXISTS ix_mguc_user_id    ON m_guest_contact (user_id);
CREATE INDEX IF NOT EXISTS ix_mguc_user_group ON m_guest_contact (user_id, default_group);
CREATE INDEX IF NOT EXISTS ix_mguc_is_active  ON m_guest_contact (user_id, is_active);

COMMENT ON TABLE  m_guest_contact                 IS 'Reusable master guest address book owned by m_user; persists across years even after invitations expire.';
COMMENT ON COLUMN m_guest_contact.whatsapp_number IS 'Normalized E.164 WhatsApp number (e.g. +919876543210); deduplicated per user_id.';


-- ============================================================================
-- 3. m_invitation (Acronym: minv)
-- ============================================================================
CREATE TABLE IF NOT EXISTS m_invitation (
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
);

CREATE INDEX IF NOT EXISTS ix_minv_user_id    ON m_invitation (user_id);
CREATE INDEX IF NOT EXISTS ix_minv_expiry     ON m_invitation (is_expired, expires_on);
CREATE INDEX IF NOT EXISTS ix_minv_created_on ON m_invitation (created_on);

COMMENT ON TABLE  m_invitation                             IS 'Master invitation record; stores occasion/plan inline (no lookup JOINs) and view_count (no event-log table).';
COMMENT ON COLUMN m_invitation.public_uid                  IS 'Opaque public/S3 prefix ID used for invites/{public_uid}/ media isolation.';
COMMENT ON COLUMN m_invitation.original_published_event_on IS 'Locked on paid publish to enforce ±30-day reschedule anti-abuse guard.';


-- ============================================================================
-- 4. r_invitation_guest (Acronym: ring)
-- ============================================================================
CREATE TABLE IF NOT EXISTS r_invitation_guest (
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
);

CREATE INDEX IF NOT EXISTS ix_ring_invitation_id    ON r_invitation_guest (invitation_id);
CREATE INDEX IF NOT EXISTS ix_ring_guest_contact_id ON r_invitation_guest (guest_contact_id);
CREATE INDEX IF NOT EXISTS ix_ring_inv_phone        ON r_invitation_guest (invitation_id, whatsapp_number);
CREATE INDEX IF NOT EXISTS ix_ring_whatsapp_number  ON r_invitation_guest (whatsapp_number);
CREATE INDEX IF NOT EXISTS ix_ring_inv_reply        ON r_invitation_guest (invitation_id, reply_status);

COMMENT ON TABLE  r_invitation_guest             IS 'Unified per-invitation guest record: links m_invitation to m_guest_contact and tracks delivery, opens, and RSVP in one row. Purged on invite expiry.';
COMMENT ON COLUMN r_invitation_guest.is_unlisted IS '0 for host-added guests; 1 for open-link visitors who submitted an RSVP without a personal code.';


-- ============================================================================
-- 5. t_payment (Acronym: tpay) — Modeled on crm_payment_controller
-- ============================================================================
CREATE TABLE IF NOT EXISTS t_payment (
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
);

CREATE INDEX IF NOT EXISTS ix_tpay_user_id       ON t_payment (user_id);
CREATE INDEX IF NOT EXISTS ix_tpay_invitation_id ON t_payment (invitation_id);
CREATE INDEX IF NOT EXISTS ix_tpay_status        ON t_payment (payment_status);
CREATE INDEX IF NOT EXISTS ix_tpay_created_on    ON t_payment (created_on);

COMMENT ON TABLE  t_payment                      IS 'Payment controller ledger modeled on crm_payment_controller: GUID transaction ref, expected vs received amount, provider ref, refund ref, error code, and attempts.';
COMMENT ON COLUMN t_payment.guid                 IS 'Unique CHAR(36) UUID reference generated by Vikiora and passed to the payment gateway as receipt/reference ID.';
COMMENT ON COLUMN t_payment.payment_provider_ref IS 'External gateway order/payment reference (e.g. Razorpay order_id).';
COMMENT ON COLUMN t_payment.error_code           IS 'Gateway failure/decline error code when payment_status = failed.';


-- ============================================================================
-- 6. m_invitation_media (Acronym: mmed)
--    Categorized invitation photos (BRIDE_001.jpg, etc.) & final videos stored
--    in private Cloudflare R2 with strict 15-day post-wedding cleanup tracking.
-- ============================================================================
CREATE TABLE IF NOT EXISTS m_invitation_media (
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
);

CREATE INDEX IF NOT EXISTS ix_mmed_invitation_id ON m_invitation_media (invitation_id);
CREATE INDEX IF NOT EXISTS ix_mmed_inv_category  ON m_invitation_media (invitation_id, category, sort_order);
CREATE INDEX IF NOT EXISTS ix_mmed_r2_cleanup    ON m_invitation_media (r2_status, r2_cleanup_on);

COMMENT ON TABLE  m_invitation_media               IS 'Categorized invitation photos & generated videos stored in private Cloudflare R2; auto-deleted 15 days after the wedding/event date.';
COMMENT ON COLUMN m_invitation_media.std_filename  IS 'Standardized category serial filename (e.g. BRIDE_001.jpg, FAMILY_002.webp).';
COMMENT ON COLUMN m_invitation_media.r2_cleanup_on IS 'Strict R2 auto-deletion timestamp (wedding/event date + 15 days).';


-- ============================================================================
-- 7. r_scene_media (Acronym: rsme)
--    Maps uploaded m_invitation_media photos to template scenes/slots with
--    focal-point & crop metadata.
-- ============================================================================
CREATE TABLE IF NOT EXISTS r_scene_media (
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
);

CREATE INDEX IF NOT EXISTS ix_rsme_invitation_id ON r_scene_media (invitation_id, scene_id, sort_order);
CREATE INDEX IF NOT EXISTS ix_rsme_media_id      ON r_scene_media (media_id);

COMMENT ON TABLE  r_scene_media IS 'Maps categorized invitation photos to specific template scenes/slots with focal-point crop metadata.';
