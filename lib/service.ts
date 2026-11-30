import { q, one, getInvitationBySlug } from './db';
import type { InvitationRow, InviteConfig, PlanId } from './types';
import { PLANS, normalizePlanId } from './plans';
import { id, secretKey, slugify } from './util';
import { deleteImageByUrl, deletePrefix, invitePrefix } from './storage';
import {
  buildEventTitle,
  computeExpiresAt,
  resolveLastEventDate,
  validateRescheduleWindow,
} from './expiry';

export async function uniqueSlug(names: string[]): Promise<string> {
  const base = slugify(names.join('-'));
  let slug = base;
  for (let i = 0; i < 6; i++) {
    if (!(await getInvitationBySlug(slug))) return slug;
    slug = `${base}-${id(4).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`;
  }
  return `${base}-${id(8).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`;
}

export async function createInvitation(config: InviteConfig, ownerName: string | null, ownerPhone: string | null) {
  const inv = {
    id: id(14),
    slug: await uniqueSlug(config.names),
    manageKey: secretKey(),
  };
  const now = new Date();
  const lastEventDate = resolveLastEventDate(config);
  const expiresAt = computeExpiresAt({ planId: 'free', createdAt: now, lastEventDate });
  const eventTitle = buildEventTitle(config);

  await q(
    `INSERT INTO invitations (
       id, slug, manage_key, template, occasion, config, plan, status, event_title,
       owner_name, owner_phone, event_at, last_event_at, expires_at
     ) VALUES ($1,$2,$3,$4,$5,$6,'free','ACTIVE',$7,$8,$9,$10,$11,$12)`,
    [
      inv.id, inv.slug, inv.manageKey, config.template, config.occasion, JSON.stringify(config),
      eventTitle, ownerName, ownerPhone, new Date(config.dateTime), lastEventDate, expiresAt,
    ],
  );
  return { ...inv, expiresAt: expiresAt.toISOString(), eventTitle };
}

export async function updateInvitation(
  row: InvitationRow,
  config: InviteConfig,
  ownerName: string | null,
  ownerPhone: string | null,
): Promise<{ ok: true; expiresAt: string } | { ok: false; error: string }> {
  if (row.status === 'EXPIRED') {
    return { ok: false, error: 'This invitation has concluded and can no longer be edited.' };
  }
  const lastEventDate = resolveLastEventDate(config);
  const check = validateRescheduleWindow(row.original_published_event_at, lastEventDate);
  if (!check.ok) return check;

  const expiresAt = computeExpiresAt({
    planId: row.plan,
    createdAt: row.created_at,
    lastEventDate,
  });
  const eventTitle = buildEventTitle(config);

  await q(
    `UPDATE invitations
        SET template=$2, occasion=$3, config=$4, event_title=$5, owner_name=$6, owner_phone=$7,
            event_at=$8, last_event_at=$9, expires_at=$10, updated_at=now()
      WHERE id=$1`,
    [
      row.id, config.template, config.occasion, JSON.stringify(config), eventTitle,
      ownerName, ownerPhone, new Date(config.dateTime), lastEventDate, expiresAt,
    ],
  );

  // Remove photos/videos that the host took out of the invitation.
  const kept = new Set([...config.photos, config.video ?? '']);
  for (const u of [...row.config.photos, row.config.video ?? '']) {
    if (u && !kept.has(u)) await deleteImageByUrl(u).catch(() => {});
  }
  return { ok: true, expiresAt: expiresAt.toISOString() };
}

export async function deleteInvitation(row: InvitationRow) {
  await deletePrefix(invitePrefix(row.id)).catch(() => {});
  for (const u of [...row.config.photos, row.config.video ?? '']) if (u) await deleteImageByUrl(u).catch(() => {});
  await q('DELETE FROM invitations WHERE id=$1', [row.id]);
}

/**
 * Unlocks a paid plan (after server verification), locks `original_published_event_at`
 * to prevent indefinite date-extending abuse, and recalculates `expires_at`.
 */
export async function applyPlan(invitationId: string, plan: PlanId) {
  const norm = normalizePlanId(plan);
  if (!(norm in PLANS)) return;
  const row = await one<InvitationRow>('SELECT * FROM invitations WHERE id=$1', [invitationId]);
  if (!row) return;
  const lastEventDate = row.last_event_at ? new Date(row.last_event_at) : resolveLastEventDate(row.config);
  const originalPublished = row.original_published_event_at ? new Date(row.original_published_event_at) : lastEventDate;
  const expiresAt = computeExpiresAt({ planId: norm, createdAt: row.created_at, lastEventDate });
  await q(
    `UPDATE invitations
        SET plan=$2, paid_at=COALESCE(paid_at, now()),
            original_published_event_at=$3, last_event_at=$4, expires_at=$5
      WHERE id=$1`,
    [invitationId, norm, originalPublished, lastEventDate, expiresAt],
  );
}

/**
 * Privacy-First Auto-Purge for a single expired invitation:
 * 1. Recursively deletes all S3/local media under `invites/{inviteId}/` + any legacy asset URLs.
 * 2. Permanently wipes guest records, phone numbers, RSVPs, notes, events, and PII from the DB.
 * 3. Retains ONLY non-sensitive `event_title` and `status = 'EXPIRED'` so `/invite/[slug]` & `/i/[slug]`
 *    render the branded "Celebration Concluded" screen (never 404).
 */
export async function purgeExpiredInvitation(row: InvitationRow): Promise<void> {
  await deletePrefix(invitePrefix(row.id)).catch(() => {});
  for (const u of [...(row.config?.photos ?? []), row.config?.video ?? '']) {
    if (u) await deleteImageByUrl(u).catch(() => {});
  }
  await q('DELETE FROM rsvps WHERE invitation_id=$1', [row.id]);
  await q('DELETE FROM guests WHERE invitation_id=$1', [row.id]);
  await q('DELETE FROM events WHERE invitation_id=$1', [row.id]);

  const preservedTitle = row.event_title || buildEventTitle(row.config);
  const scrubbedConfig: InviteConfig = {
    occasion: row.occasion,
    template: row.template,
    language: row.config?.language === 'hi' ? 'hi' : 'en',
    names: [],
    dateTime: '',
    venue: { name: '', address: '' },
    events: [],
    photos: [],
    video: null,
    music: null,
  };

  await q(
    `UPDATE invitations
        SET status='EXPIRED', expired_at=now(), event_title=$2,
            owner_name=NULL, owner_phone=NULL, config=$3, updated_at=now()
      WHERE id=$1`,
    [row.id, preservedTitle, JSON.stringify(scrubbedConfig)],
  );
}

/**
 * Scheduled Cleanup Worker:
 * Finds all active invitations where `now() > expires_at` (plus legacy rows > 90 days past event)
 * and executes S3 folder deletion + full PII/guest purge.
 */
export async function runInvitationExpiryCleanup(limit = 200): Promise<{ expired: number; ids: string[] }> {
  const now = new Date();
  const cutoff90 = new Date(Date.now() - 90 * 86_400_000);
  const due = await q<InvitationRow>(
    `SELECT * FROM invitations
      WHERE status <> 'EXPIRED'
        AND (
          (expires_at IS NOT NULL AND expires_at < $1)
          OR (expires_at IS NULL AND event_at < $2)
        )
      LIMIT $3`,
    [now, cutoff90, limit],
  );
  for (const row of due) {
    await purgeExpiredInvitation(row);
  }
  return { expired: due.length, ids: due.map((r) => r.id) };
}

export async function stats(invitationId: string) {
  const guests = await q<{ n: string }>('SELECT count(*) AS n FROM guests WHERE invitation_id=$1', [invitationId]);
  const opened = await q<{ n: string }>(
    `SELECT count(DISTINCT guest_id) AS n FROM events WHERE invitation_id=$1 AND type='opened' AND guest_id IS NOT NULL`,
    [invitationId],
  );
  const views = await q<{ n: string }>(`SELECT count(*) AS n FROM events WHERE invitation_id=$1 AND type='opened'`, [invitationId]);
  const rs = await q<{ reply: string; n: string; p: string }>(
    `SELECT reply, count(*) AS n, COALESCE(sum(people),0) AS p FROM rsvps WHERE invitation_id=$1 GROUP BY reply`,
    [invitationId],
  );
  const get = (r: string) => rs.find((x) => x.reply === r);
  return {
    guests: Number(guests[0]?.n ?? 0),
    openedGuests: Number(opened[0]?.n ?? 0),
    views: Number(views[0]?.n ?? 0),
    yes: Number(get('yes')?.n ?? 0),
    yesPeople: Number(get('yes')?.p ?? 0),
    no: Number(get('no')?.n ?? 0),
    maybe: Number(get('maybe')?.n ?? 0),
  };
}

export async function ownerOf(key: string) {
  return one<InvitationRow>('SELECT * FROM invitations WHERE manage_key=$1', [key]);
}
