import {
  INVITATION_SELECT,
  getInvitationById,
  getInvitationByKey,
  getInvitationBySlug,
  one,
  q,
} from './db';
import type { InvitationRow, InviteAddons, InviteConfig, PlanId } from './types';
import { PLANS, normalizePlanId } from './plans';
import { id, secretKey, slugify } from './util';
import { customerInvitePrefix, deleteImageByUrl, deleteObject, deletePrefix, invitePrefix, keyFromUrl } from './storage';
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

export async function createInvitation(
  config: InviteConfig,
  ownerName: string | null,
  ownerPhone: string | null,
  userId: string | number | null = null,
) {
  const publicUid = id(14);
  const slug = await uniqueSlug(config.names);
  const manageKey = secretKey();

  const now = new Date();
  const lastEventDate = resolveLastEventDate(config);
  const expiresAt = computeExpiresAt({ planId: 'free', createdAt: now, lastEventDate });
  const eventTitle = buildEventTitle(config);

  const countryCode = (config.country || 'IN').toUpperCase().slice(0, 2);
  const languageCode = (config.language || 'en').slice(0, 16);

  const inserted = await one<{ id: string }>(
    `INSERT INTO m_invitation (
       public_uid, user_id, slug, manage_key, occasion, plan,
       template_code, country_code, language_code, config_json,
       event_title, owner_name, owner_phone, event_on, last_event_on, expires_on,
       is_expired
     ) VALUES ($1,$2,$3,$4,$5,'free',$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,0)
     RETURNING id`,
    [
      publicUid, userId, slug, manageKey, config.occasion,
      config.template, countryCode, languageCode, JSON.stringify(config),
      eventTitle, ownerName, ownerPhone, new Date(config.dateTime), lastEventDate, expiresAt,
    ],
  );

  return {
    id: String(inserted?.id ?? publicUid),
    publicUid,
    slug,
    manageKey,
    expiresAt: expiresAt.toISOString(),
    eventTitle,
  };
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
  const countryCode = (config.country || 'IN').toUpperCase().slice(0, 2);
  const languageCode = (config.language || 'en').slice(0, 16);

  await q(
    `UPDATE m_invitation
        SET template_code=$2, occasion=$3, country_code=$4, language_code=$5,
            config_json=$6, event_title=$7, owner_name=$8, owner_phone=$9,
            event_on=$10, last_event_on=$11, expires_on=$12, updated_on=CURRENT_TIMESTAMP
      WHERE id=$1`,
    [
      row.id, config.template, config.occasion, countryCode, languageCode,
      JSON.stringify(config), eventTitle, ownerName, ownerPhone,
      new Date(config.dateTime), lastEventDate, expiresAt,
    ],
  );

  const ownPrefixes = [
    invitePrefix(row.public_uid || String(row.id)),
    customerInvitePrefix(row.user_id, row.public_uid || String(row.id)),
  ];
  const isOwnedUrl = (u: string) => {
    const k = keyFromUrl(u);
    return Boolean(k && ownPrefixes.some((p) => k.startsWith(p)));
  };
  const kept = new Set([...config.photos, config.video ?? '']);
  for (const u of [...row.config.photos, row.config.video ?? '']) {
    if (u && !kept.has(u) && isOwnedUrl(u)) await deleteImageByUrl(u).catch(() => {});
  }
  return { ok: true, expiresAt: expiresAt.toISOString() };
}

export async function deleteInvitation(row: InvitationRow) {
  const p1 = invitePrefix(row.public_uid || String(row.id));
  const p2 = customerInvitePrefix(row.user_id, row.public_uid || String(row.id));
  await deletePrefix(p1).catch(() => {});
  await deletePrefix(p2).catch(() => {});
  for (const u of [...row.config.photos, row.config.video ?? '']) {
    const k = u ? keyFromUrl(u) : null;
    if (u && k && (k.startsWith(p1) || k.startsWith(p2))) await deleteImageByUrl(u).catch(() => {});
  }
  await q('DELETE FROM m_invitation WHERE id=$1', [row.id]);
}

export async function applyPlan(invitationId: string | number, plan: PlanId, purchasedAddons?: InviteAddons | null) {
  const norm = normalizePlanId(plan);
  if (!(norm in PLANS)) return;
  const row = await getInvitationById(invitationId);
  if (!row) return;
  const lastEventDate = row.last_event_at ? new Date(row.last_event_at) : resolveLastEventDate(row.config);
  const originalPublished = row.original_published_event_at ? new Date(row.original_published_event_at) : lastEventDate;
  const expiresAt = computeExpiresAt({ planId: norm, createdAt: row.created_at, lastEventDate });
  const mergedAddons: InviteAddons | undefined = purchasedAddons
    ? {
        extraPhotos: Boolean(row.config.addons?.extraPhotos || purchasedAddons.extraPhotos),
        guestList: Boolean(row.config.addons?.guestList || purchasedAddons.guestList),
        videoBundle: Boolean(row.config.addons?.videoBundle || purchasedAddons.videoBundle),
        ...(purchasedAddons.videoTemplateId || row.config.addons?.videoTemplateId
          ? { videoTemplateId: purchasedAddons.videoTemplateId || row.config.addons?.videoTemplateId }
          : {}),
      }
    : row.config.addons;
  const updatedConfig = mergedAddons ? { ...row.config, addons: mergedAddons } : row.config;
  await q(
    `UPDATE m_invitation
        SET plan=$2, paid_on=COALESCE(paid_on, CURRENT_TIMESTAMP),
            config_json=$6::jsonb,
            original_published_event_on=$3, last_event_on=$4, expires_on=$5,
            updated_on=CURRENT_TIMESTAMP
      WHERE id=$1`,
    [row.id, norm, originalPublished, lastEventDate, expiresAt, JSON.stringify(updatedConfig)],
  );
}

/**
 * Privacy-First Auto-Purge for a single expired invitation:
 * 1. Deletes S3/local media under `invites/{public_uid}/` + any legacy URLs.
 * 2. Deletes per-invitation rows in `r_invitation_guest` (including opens & RSVPs).
 *    (`m_guest_contact` reusable address book stays untouched!)
 * 3. Retains ONLY non-sensitive `event_title` and `is_expired = 1`.
 */
export async function purgeExpiredInvitation(row: InvitationRow): Promise<void> {
  await deletePrefix(invitePrefix(row.public_uid || String(row.id))).catch(() => {});
  await deletePrefix(customerInvitePrefix(row.user_id, row.public_uid || String(row.id))).catch(() => {});
  for (const u of [...(row.config?.photos ?? []), row.config?.video ?? '']) {
    if (u) await deleteImageByUrl(u).catch(() => {});
  }
  await q(
    `UPDATE m_invitation_media
        SET r2_status='deleted', r2_deleted_on=COALESCE(r2_deleted_on, CURRENT_TIMESTAMP), updated_on=CURRENT_TIMESTAMP
      WHERE invitation_id=$1 AND r2_status <> 'deleted'`,
    [row.id],
  ).catch(() => {});
  await q('DELETE FROM r_invitation_guest WHERE invitation_id=$1', [row.id]);

  const preservedTitle = row.event_title || buildEventTitle(row.config);
  const scrubbedConfig: InviteConfig = {
    occasion: row.occasion,
    template: row.template,
    language: row.config?.language || 'en',
    names: [],
    dateTime: '',
    venue: { name: '', address: '' },
    events: [],
    photos: [],
    video: null,
    music: null,
  };

  await q(
    `UPDATE m_invitation
        SET is_expired=1, expired_on=CURRENT_TIMESTAMP, event_title=$2,
            owner_name=NULL, owner_phone=NULL, config_json=$3, updated_on=CURRENT_TIMESTAMP
      WHERE id=$1`,
    [row.id, preservedTitle, JSON.stringify(scrubbedConfig)],
  );
}

export async function runInvitationExpiryCleanup(limit = 200): Promise<{ expired: number; ids: string[] }> {
  const now = new Date();
  const cutoff90 = new Date(Date.now() - 90 * 86_400_000);
  const due = await q<InvitationRow>(
    `${INVITATION_SELECT}
      WHERE is_expired = 0
        AND (
          (expires_on IS NOT NULL AND expires_on < $1)
          OR (expires_on IS NULL AND event_on < $2)
        )
      LIMIT $3`,
    [now, cutoff90, limit],
  );
  for (const row of due) {
    await purgeExpiredInvitation(row);
  }
  return { expired: due.length, ids: due.map((r) => String(r.id)) };
}

/**
 * Strict 15-Day Post-Wedding R2 Auto-Cleanup (idempotent).
 * Deletes stored media objects from Cloudflare R2 / local storage once `r2_cleanup_on < NOW()`,
 * and marks `r2_status = 'deleted'` with `r2_deleted_on`.
 */
export async function runR2MediaCleanup(limit = 500): Promise<{ deleted: number; ids: string[] }> {
  const now = new Date();
  const due = await q<{ id: string; r2_key: string; invitation_id: string }>(
    `SELECT id, r2_key, invitation_id
       FROM m_invitation_media
      WHERE r2_status = 'stored'
        AND r2_cleanup_on IS NOT NULL
        AND r2_cleanup_on < $1
      LIMIT $2`,
    [now, limit],
  );
  const deletedIds: string[] = [];
  for (const item of due) {
    await deleteObject(item.r2_key).catch(() => {});
    await q(
      `UPDATE m_invitation_media
          SET r2_status = 'deleted',
              r2_deleted_on = CURRENT_TIMESTAMP,
              updated_on = CURRENT_TIMESTAMP
        WHERE id = $1`,
      [item.id],
    );
    deletedIds.push(String(item.id));
  }
  return { deleted: deletedIds.length, ids: deletedIds };
}

export async function stats(invitationId: string | number) {
  const inv = await one<{ view_count: number }>('SELECT view_count FROM m_invitation WHERE id=$1', [invitationId]);
  const gStats = await one<{ guests: string; opened: string }>(
    `SELECT
       COUNT(*) FILTER (WHERE is_unlisted = 0) AS guests,
       COUNT(*) FILTER (WHERE is_unlisted = 0 AND open_count > 0) AS opened
     FROM r_invitation_guest
     WHERE invitation_id = $1`,
    [invitationId],
  );
  const rs = await q<{ reply_status: string; n: string; p: string }>(
    `SELECT reply_status, COUNT(*) AS n, COALESCE(SUM(headcount), 0) AS p
       FROM r_invitation_guest
      WHERE invitation_id = $1 AND reply_status IS NOT NULL
      GROUP BY reply_status`,
    [invitationId],
  );
  const get = (r: string) => rs.find((x) => x.reply_status === r);
  return {
    guests: Number(gStats?.guests ?? 0),
    openedGuests: Number(gStats?.opened ?? 0),
    views: Number(inv?.view_count ?? 0),
    yes: Number(get('yes')?.n ?? 0),
    yesPeople: Number(get('yes')?.p ?? 0),
    no: Number(get('no')?.n ?? 0),
    maybe: Number(get('maybe')?.n ?? 0),
  };
}

export async function ownerOf(key: string) {
  return getInvitationByKey(key);
}
