import { one, q } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { computeR2CleanupDate, isPhotoCategory } from '@/lib/photo-config';
import { sanitizeConfig } from '@/lib/validate';
import { createInvitation } from '@/lib/service';
import { clientIp, err, json, normalizePhone, rateLimit, siteUrl } from '@/lib/util';

type DraftMediaInput = {
  id: string;
  category: string;
  serialNo: number;
  stdFilename: string;
  origFilename: string;
  r2Key: string;
  mimeType: string;
  fileBytes: number;
  sortOrder: number;
};

type DraftAssignmentInput = {
  sceneId: string;
  slotId: string;
  mediaId: string;
  focalX?: number;
  focalY?: number;
  zoomPct?: number;
  sortOrder?: number;
};

export async function POST(req: Request) {
  if (!rateLimit(`create:${clientIp(req)}`, 20, 3_600_000)) return err('Too many invitations. Please try later.', 429);
  const user = await getSessionUser();
  if (!user) return err('Please sign in before creating an invitation.', 401);

  const body = await req.json().catch(() => null);
  const { config, error } = sanitizeConfig(body?.config);
  if (!config) return err(error || 'Invalid details.');
  const ownerName =
    (typeof body?.ownerName === 'string' ? body.ownerName.trim().slice(0, 80) : '') || user.displayName || null;
  const ownerPhone = normalizePhone(body?.ownerPhone) || user.mobile || null;
  const inv = await createInvitation(config, ownerName, ownerPhone, user.id);

  // Persist categorized draft photos & scene assignments created in Photo Manager before saving
  const draftMedia: DraftMediaInput[] = Array.isArray(body?.draftMedia) ? body.draftMedia.slice(0, 20) : [];
  const draftAssignments: DraftAssignmentInput[] = Array.isArray(body?.draftAssignments)
    ? body.draftAssignments.slice(0, 30)
    : [];

  if (draftMedia.length > 0) {
    const r2CleanupOn = computeR2CleanupDate(config.dateTime);
    const idMap = new Map<string, string>();
    for (const m of draftMedia) {
      if (!m || !isPhotoCategory(m.category) || typeof m.r2Key !== 'string' || !m.r2Key.startsWith('customers/')) {
        continue;
      }
      const inserted = await one<{ id: string }>(
        `INSERT INTO m_invitation_media (
           invitation_id, category, serial_no, std_filename, orig_filename,
           r2_key, mime_type, file_bytes, sort_order, r2_status, r2_cleanup_on
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'stored',$10)
         ON CONFLICT (r2_key) DO NOTHING
         RETURNING id`,
        [
          inv.id,
          m.category,
          Math.max(1, Number(m.serialNo) || 1),
          String(m.stdFilename || '').slice(0, 128),
          String(m.origFilename || '').slice(0, 255),
          m.r2Key.slice(0, 512),
          String(m.mimeType || 'image/jpeg').slice(0, 64),
          Math.max(0, Number(m.fileBytes) || 0),
          Math.max(0, Number(m.sortOrder) || 0),
          r2CleanupOn,
        ],
      ).catch(() => null);
      if (inserted?.id) idMap.set(String(m.id), String(inserted.id));
    }

    for (const a of draftAssignments) {
      const realMediaId = idMap.get(String(a?.mediaId));
      if (!realMediaId || !a.sceneId || !a.slotId) continue;
      await q(
        `INSERT INTO r_scene_media (invitation_id, scene_id, slot_id, media_id, focal_x, focal_y, zoom_pct, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (invitation_id, scene_id, slot_id, media_id) DO NOTHING`,
        [
          inv.id,
          String(a.sceneId).slice(0, 64),
          String(a.slotId).slice(0, 64),
          realMediaId,
          Math.max(0, Math.min(100, Math.round(Number(a.focalX ?? 50)))),
          Math.max(0, Math.min(100, Math.round(Number(a.focalY ?? 50)))),
          Math.max(80, Math.min(200, Math.round(Number(a.zoomPct ?? 100)))),
          Math.max(0, Number(a.sortOrder ?? 0)),
        ],
      ).catch(() => {});
    }
  }

  return json({
    slug: inv.slug,
    manageKey: inv.manageKey,
    manageUrl: `${siteUrl()}/manage/${inv.manageKey}`,
    inviteUrl: `${siteUrl()}/i/${inv.slug}`,
  });
}
