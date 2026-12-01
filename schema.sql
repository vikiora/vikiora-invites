-- ============================================================================
-- Vikiora Invites — PostgreSQL Database Schema (Neon / DBeaver Ready)
-- ============================================================================
-- Database : vikiora_invites
-- Schema   : public
-- Dialect  : PostgreSQL 16+ (Neon Postgres)
-- Style    : Single self-contained CREATE TABLE per entity (no ALTER TABLE),
--            named PK / UNIQUE / FK / CHECK constraints, named indexes (ix_*),
--            and explicit column types & inline comments.
-- ============================================================================


-- ============================================================================
-- 1. invitations
--    Master invitation record: template, occasion, JSON config, Event Pass plan,
--    multi-day privacy-first expiry lifecycle, and WhatsApp API blast quota.
-- ============================================================================
CREATE TABLE IF NOT EXISTS invitations (
  id                          VARCHAR(32)   NOT NULL,                       -- Unique invitation record ID
  slug                        VARCHAR(120)  NOT NULL,                       -- Public URL slug (/invite/<slug>) [UNIQUE]
  manage_key                  VARCHAR(64)   NOT NULL,                       -- Private host dashboard key (/manage/<key>) [UNIQUE]
  template                    VARCHAR(80)   NOT NULL,                       -- Standalone HTML template ID (data/templates/<id>.html)
  occasion                    VARCHAR(32)   NOT NULL,                       -- Event category: wedding | birthday | anniversary | housewarming | engagement | celebration
  config                      JSONB         NOT NULL,                       -- Full invitation JSON (names, venue, events, language, country, locale, media)
  plan                        VARCHAR(20)   NOT NULL DEFAULT 'free',        -- Event Pass tier: free | silver | gold | platinum
  owner_name                  VARCHAR(120)  DEFAULT NULL,                   -- Host display name (purged on expiry)
  owner_phone                 VARCHAR(32)   DEFAULT NULL,                   -- Host WhatsApp/contact phone (purged on expiry)
  event_at                    TIMESTAMPTZ   DEFAULT NULL,                   -- Primary event date & time (ISO-8601)
  last_event_at               TIMESTAMPTZ   DEFAULT NULL,                   -- Final day of multi-day celebration (used to calculate expires_at)
  original_published_event_at TIMESTAMPTZ   DEFAULT NULL,                   -- Locked on paid publish to enforce ±30-day reschedule window
  expires_at                  TIMESTAMPTZ   DEFAULT NULL,                   -- Privacy-first auto-purge timestamp
  expired_at                  TIMESTAMPTZ   DEFAULT NULL,                   -- Timestamp when media & PII auto-purge completed
  status                      VARCHAR(20)   NOT NULL DEFAULT 'ACTIVE',      -- Lifecycle state: ACTIVE | EXPIRED
  event_title                 VARCHAR(200)  DEFAULT NULL,                   -- Non-sensitive title preserved after PII purge for Concluded screen
  api_blasts_used             INTEGER       NOT NULL DEFAULT 0,             -- Count of Vikiora WhatsApp Business API blasts consumed
  paid_at                     TIMESTAMPTZ   DEFAULT NULL,                   -- Timestamp of first paid Event Pass activation
  consent_at                  TIMESTAMPTZ   DEFAULT NULL,                   -- Timestamp host confirmed guest-contact permission
  updated_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),         -- Record last updated timestamp
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),         -- Record created timestamp

  CONSTRAINT pk_inv_id          PRIMARY KEY (id),
  CONSTRAINT un_inv_slug        UNIQUE (slug),                              -- Unique public invite link slug
  CONSTRAINT un_inv_manage_key  UNIQUE (manage_key),                        -- Unique private management link token
  CONSTRAINT ck_inv_occasion    CHECK (occasion IN ('wedding', 'birthday', 'anniversary', 'housewarming', 'engagement', 'celebration')),
  CONSTRAINT ck_inv_plan        CHECK (plan IN ('free', 'silver', 'gold', 'platinum')),
  CONSTRAINT ck_inv_status      CHECK (status IN ('ACTIVE', 'EXPIRED')),
  CONSTRAINT ck_inv_api_blasts  CHECK (api_blasts_used >= 0)
);

CREATE INDEX IF NOT EXISTS ix_inv_status      ON invitations (status);
CREATE INDEX IF NOT EXISTS ix_inv_plan        ON invitations (plan);
CREATE INDEX IF NOT EXISTS ix_inv_occasion    ON invitations (occasion);
CREATE INDEX IF NOT EXISTS ix_inv_expires_at  ON invitations (expires_at);
CREATE INDEX IF NOT EXISTS ix_inv_event_at    ON invitations (event_at);
CREATE INDEX IF NOT EXISTS ix_inv_created_at  ON invitations (created_at);


-- ============================================================================
-- 2. guests
--    Per-invitation guest directory: normalized WhatsApp number, side/group,
--    VIP custom note, personalized link code, and WhatsApp delivery tracking.
-- ============================================================================
CREATE TABLE IF NOT EXISTS guests (
  id             VARCHAR(32)   NOT NULL,                                    -- Unique guest record ID
  invitation_id  VARCHAR(32)   NOT NULL,                                    -- Parent invitation ID [FK -> invitations.id]
  name           VARCHAR(100)  NOT NULL,                                    -- Guest display name (e.g. "Mr. Rajesh Sharma & Family")
  relationship   VARCHAR(60)   DEFAULT NULL,                                -- Side / Group tag (e.g. Groom Side, Bride Side, VIP, Family)
  phone          VARCHAR(32)   DEFAULT NULL,                                -- Normalized E.164 WhatsApp number (e.g. +919876543210)
  custom_note    VARCHAR(200)  DEFAULT NULL,                                -- Optional VIP note injected into WhatsApp {custom_note}
  sent_at        TIMESTAMPTZ   DEFAULT NULL,                                -- Timestamp when invitation was sent to this guest
  sent_via       VARCHAR(20)   DEFAULT NULL,                                -- Delivery channel: wa_me | vikiora_api
  code           VARCHAR(32)   NOT NULL,                                    -- Unique short guest tracking code [UNIQUE]
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),                      -- Record created timestamp

  CONSTRAINT pk_gst_id            PRIMARY KEY (id),
  CONSTRAINT un_gst_code          UNIQUE (code),                            -- Globally unique personal guest tracking code
  CONSTRAINT fk_gst_invitation_id FOREIGN KEY (invitation_id)
    REFERENCES invitations (id) ON DELETE CASCADE,
  CONSTRAINT ck_gst_sent_via      CHECK (sent_via IS NULL OR sent_via IN ('wa_me', 'vikiora_api'))
);

CREATE INDEX IF NOT EXISTS ix_gst_invitation_id ON guests (invitation_id);
CREATE INDEX IF NOT EXISTS ix_gst_phone         ON guests (invitation_id, phone);
CREATE INDEX IF NOT EXISTS ix_gst_relationship  ON guests (relationship);
CREATE INDEX IF NOT EXISTS ix_gst_sent_at       ON guests (sent_at);


-- ============================================================================
-- 3. rsvps
--    Guest RSVP responses and headcounts (linked to guests.id for invited
--    guests, or NULL guest_id for open-link replies).
-- ============================================================================
CREATE TABLE IF NOT EXISTS rsvps (
  id             VARCHAR(32)   NOT NULL,                                    -- Unique RSVP record ID
  invitation_id  VARCHAR(32)   NOT NULL,                                    -- Parent invitation ID [FK -> invitations.id]
  guest_id       VARCHAR(32)   DEFAULT NULL,                                -- Optional guest ID [FK -> guests.id] (NULL for unlisted guest)
  name           VARCHAR(100)  NOT NULL,                                    -- Responder name
  reply          VARCHAR(16)   NOT NULL,                                    -- RSVP response: yes | no | maybe
  people         INTEGER       NOT NULL DEFAULT 1,                          -- Attending headcount (0 when declined)
  note           VARCHAR(500)  DEFAULT NULL,                                -- Optional blessings, wishes, or dietary note
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),                      -- Record created timestamp

  CONSTRAINT pk_rsvp_id            PRIMARY KEY (id),
  CONSTRAINT fk_rsvp_invitation_id FOREIGN KEY (invitation_id)
    REFERENCES invitations (id) ON DELETE CASCADE,
  CONSTRAINT fk_rsvp_guest_id      FOREIGN KEY (guest_id)
    REFERENCES guests (id) ON DELETE CASCADE,
  CONSTRAINT ck_rsvp_reply         CHECK (reply IN ('yes', 'no', 'maybe')),
  CONSTRAINT ck_rsvp_people        CHECK (people >= 0 AND people <= 20)
);

CREATE INDEX IF NOT EXISTS ix_rsvp_invitation_id ON rsvps (invitation_id);
CREATE INDEX IF NOT EXISTS ix_rsvp_guest_id      ON rsvps (guest_id);
CREATE INDEX IF NOT EXISTS ix_rsvp_reply         ON rsvps (reply);
CREATE INDEX IF NOT EXISTS ix_rsvp_created_at    ON rsvps (created_at);


-- ============================================================================
-- 4. events
--    Analytics & delivery telemetry log (opened, sent, video, calendar,
--    map, rsvp) per invitation and optional guest.
-- ============================================================================
CREATE TABLE IF NOT EXISTS events (
  id             BIGSERIAL     NOT NULL,                                    -- Auto-incrementing event log ID
  invitation_id  VARCHAR(32)   NOT NULL,                                    -- Parent invitation ID [FK -> invitations.id]
  guest_id       VARCHAR(32)   DEFAULT NULL,                                -- Optional guest ID [FK -> guests.id]
  type           VARCHAR(24)   NOT NULL,                                    -- Event type: opened | sent | video | calendar | map | rsvp
  ua             VARCHAR(64)   DEFAULT NULL,                                -- Device or channel tag (phone, desktop, wa_me, vikiora_api)
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),                      -- Event timestamp

  CONSTRAINT pk_evt_id            PRIMARY KEY (id),
  CONSTRAINT fk_evt_invitation_id FOREIGN KEY (invitation_id)
    REFERENCES invitations (id) ON DELETE CASCADE,
  CONSTRAINT fk_evt_guest_id      FOREIGN KEY (guest_id)
    REFERENCES guests (id) ON DELETE CASCADE,
  CONSTRAINT ck_evt_type          CHECK (type IN ('opened', 'sent', 'video', 'calendar', 'map', 'rsvp'))
);

CREATE INDEX IF NOT EXISTS ix_evt_inv_type   ON events (invitation_id, type);
CREATE INDEX IF NOT EXISTS ix_evt_guest_id   ON events (guest_id);
CREATE INDEX IF NOT EXISTS ix_evt_created_at ON events (created_at);


-- ============================================================================
-- 5. payments
--    One-time Event Pass payment orders and Razorpay / mock verification
--    records tied to an invitation.
-- ============================================================================
CREATE TABLE IF NOT EXISTS payments (
  id                  VARCHAR(32)   NOT NULL,                               -- Unique payment record ID
  invitation_id       VARCHAR(32)   NOT NULL,                               -- Parent invitation ID [FK -> invitations.id]
  plan                VARCHAR(20)   NOT NULL,                               -- Purchased tier: silver | gold | platinum
  amount_paise        INTEGER       NOT NULL,                               -- Amount in INR paise (e.g. 29900 = ₹299, 69900 = ₹699)
  gateway_order_id    VARCHAR(100)  DEFAULT NULL,                           -- Razorpay order ID (or mock order ID) [UNIQUE when present]
  gateway_payment_id  VARCHAR(100)  DEFAULT NULL,                           -- Razorpay payment ID after capture
  status              VARCHAR(20)   NOT NULL DEFAULT 'created',             -- Payment state: created | paid | failed
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),                 -- Record created timestamp

  CONSTRAINT pk_pay_id             PRIMARY KEY (id),
  CONSTRAINT un_pay_gateway_order  UNIQUE (gateway_order_id),               -- Unique payment gateway order reference
  CONSTRAINT fk_pay_invitation_id  FOREIGN KEY (invitation_id)
    REFERENCES invitations (id) ON DELETE CASCADE,
  CONSTRAINT ck_pay_plan           CHECK (plan IN ('silver', 'gold', 'platinum')),
  CONSTRAINT ck_pay_status         CHECK (status IN ('created', 'paid', 'failed')),
  CONSTRAINT ck_pay_amount_paise   CHECK (amount_paise >= 0)
);

CREATE INDEX IF NOT EXISTS ix_pay_invitation_id ON payments (invitation_id);
CREATE INDEX IF NOT EXISTS ix_pay_status        ON payments (status);
CREATE INDEX IF NOT EXISTS ix_pay_created_at    ON payments (created_at);
