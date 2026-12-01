-- ============================================================================
-- Vikiora Invites — Complete Database Schema
-- ============================================================================
-- Dialect: Cloudflare D1 (SQLite) — compatible with:
--   npx wrangler d1 execute vikiora-invites-db --remote --file=schema.sql
--
-- PostgreSQL notes (used by lib/db.ts when DATABASE_URL is set):
--   - invitations.config: JSONB (TEXT JSON string in D1/SQLite)
--   - *_at columns:       TIMESTAMPTZ DEFAULT now() (TEXT DEFAULT (datetime('now')) in D1/SQLite)
--   - events.id:          BIGSERIAL PRIMARY KEY (INTEGER PRIMARY KEY AUTOINCREMENT in D1/SQLite)
-- ============================================================================

-- 1. invitations
-- Stores each created digital invitation, its plan, expiry lifecycle, and API blast counter.
CREATE TABLE IF NOT EXISTS 
 (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  manage_key TEXT UNIQUE NOT NULL,
  template TEXT NOT NULL,
  occasion TEXT NOT NULL,
  config TEXT NOT NULL,                        -- JSON (InviteConfig: names, venue, events, language, country, locale, media)
  plan TEXT NOT NULL DEFAULT 'free',           -- free | silver | gold | platinum
  owner_name TEXT,
  owner_phone TEXT,
  event_at TEXT,                               -- Primary event date/time (ISO-8601)
  last_event_at TEXT,                          -- Final day of multi-day celebration (used for expires_at)
  original_published_event_at TEXT,            -- Locked on paid publish to enforce ±30-day reschedule guard
  expires_at TEXT,                             -- Privacy-first auto-purge timestamp
  expired_at TEXT,                             -- Set when auto-purge completes
  status TEXT NOT NULL DEFAULT 'ACTIVE',       -- ACTIVE | EXPIRED
  event_title TEXT,                            -- Non-sensitive title preserved after PII purge for Concluded view
  api_blasts_used INTEGER NOT NULL DEFAULT 0,  -- Vikiora WhatsApp Business API blasts consumed
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  paid_at TEXT,
  consent_at TEXT
);

-- 2. guests
-- Stores per-invitation guest lists, normalized WhatsApp numbers, groups, VIP notes, and send tracking.
CREATE TABLE IF NOT EXISTS guests (
  id TEXT PRIMARY KEY,
  invitation_id TEXT NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  relationship TEXT,                           -- Side / Group (e.g. Groom Side, Bride Side, VIP, Family)
  phone TEXT,                                  -- Normalized E.164 WhatsApp number (e.g. +919876543210)
  custom_note TEXT,                            -- Per-guest VIP note for WhatsApp message ({custom_note})
  sent_at TEXT,                                -- Timestamp when invite was sent
  sent_via TEXT,                               -- wa_me | vikiora_api
  code TEXT UNIQUE NOT NULL,                   -- Short guest tracking code
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS guests_inv ON guests(invitation_id);

-- 3. rsvps
-- Stores guest RSVP responses (linked to guests.id when invited personally, or NULL for open-link RSVPs).
CREATE TABLE IF NOT EXISTS rsvps (
  id TEXT PRIMARY KEY,
  invitation_id TEXT NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  guest_id TEXT REFERENCES guests(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  reply TEXT NOT NULL,                         -- yes | no | maybe
  people INTEGER NOT NULL DEFAULT 1,           -- Attending headcount
  note TEXT,                                   -- Optional blessings / dietary note
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS rsvps_inv ON rsvps(invitation_id);

-- 4. events
-- Tracks invitation analytics & delivery telemetry (opened, sent, video, calendar, map, rsvp).
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invitation_id TEXT NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  guest_id TEXT REFERENCES guests(id) ON DELETE CASCADE,
  type TEXT NOT NULL,                          -- opened | sent | video | calendar | map | rsvp
  ua TEXT,                                     -- Device or channel tag (phone, desktop, wa_me, vikiora_api)
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS events_inv ON events(invitation_id, type);

-- 5. payments
-- Stores one-time Event Pass payment orders and Razorpay / mock verification records.
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  invitation_id TEXT NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  plan TEXT NOT NULL,                          -- silver | gold | platinum
  amount_paise INTEGER NOT NULL,
  gateway_order_id TEXT,
  gateway_payment_id TEXT,
  status TEXT NOT NULL DEFAULT 'created',      -- created | paid | failed
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS payments_order ON payments(gateway_order_id);
