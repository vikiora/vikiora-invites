import { getInvitationByKey, one, q } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import {
  PHOTO_CATEGORY_MAP,
  buildR2MediaKey,
  computeR2CleanupDate,
  formatSerialFilename,
  getTemplatePhotoProfile,
  isPhotoCategory,
  suggestSceneAssignments,
  type PhotoCategoryId,
} from '@/lib/photo-config';
import { deleteObject, presignGet, publicUrl, putObject, usingS3 } from '@/lib/storage';
import { clientIp, err, json, rateLimit } from '@/lib/util';
import type { InvitationRow } from '@/lib/types';

export const runtime = 'nodejs';

const MAX_BYTES = 8 * 1024 * 1024;

type MediaDbRow = {
  id: string;
  invitation_id: string;
  category: string;
  serial_no: number;
  std_filename: string;
  orig_filename: string;
  r2_key: string;
  mime_type: string;
  file_bytes: number;
  sort_order: number;
  r2_status: string;
  r2_cleanup_on: string | null;
  created_on: string;
};

type SceneDbRow = {
  id: string;
  invitation_id: string;
  scene_id: string;
  slot_id: string;
  media_id: string;
  focal_x: number;
  focal_y: number;
  zoom_pct: number;
  sort_order: number;
};

function detectImageMagic(buf: Buffer): { ok: boolean; mime: string } {
  if (buf.length < 12) return { ok: false, mime: '' };
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ok: true, mime: 'image/jpeg' };
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { ok: true, mime: 'image/png' };
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return { ok: true, mime: 'image/webp' };
  if (buf.toString('ascii', 4, 8) === 'ftyp') {
    const brand = buf.toString('ascii', 8, 12);
    if (brand === 'avif' || brand === 'avis' || brand === 'mif1') return { ok: true, mime: 'image/avif' };
  }
  return { ok: false, mime: '' };
}

async function mapMediaRow(row: MediaDbRow) {
  const url = await presignGet(row.r2_key, 900);
  return {
    id: String(row.id),
    category: row.category,
    serialNo: Number(row.serial_no),
    stdFilename: row.std_filename,
    origFilename: row.orig_filename,
    r2Key: row.r2_key,
    url,
    mimeType: row.mime_type,
    fileBytes: Number(row.file_bytes),
    sortOrder: Number(row.sort_order),
    r2Status: row.r2_status,
    r2CleanupOn: row.r2_cleanup_on,
    createdOn: row.created_on,
  };
}

function mapSceneRow(row: SceneDbRow) {
  return {
    id: String(row.id),
    sceneId: row.scene_id,
    slotId: row.slot_id,
    mediaId: String(row.media_id),
    focalX: Number(row.focal_x),
    focalY: Number(row.focal_y),
    zoomPct: Number(row.zoom_pct),
    sortOrder: Number(row.sort_order),
  };
}

/**
 * Syncs the ordered photo URLs from scene assignments (or active categorized media)
 * back into `m_invitation.config_json.photos` so HTML templates render them automatically.
 */
async function syncPhotosToConfig(inv: InvitationRow): Promise<void> {
  const assigned = await q<{ r2_key: string }>(
    `SELECT m.r2_key
       FROM r_scene_media s
       JOIN m_invitation_media m ON m.id = s.media_id
      WHERE s.invitation_id = $1 AND m.r2_status = 'stored'
      ORDER BY s.scene_id ASC, s.sort_order ASC`,
    [inv.id],
  );
  let keys = assigned.map((r) => r.r2_key);
  if (keys.length === 0) {
    const allMedia = await q<{ r2_key: string }>(
      `SELECT r2_key
         FROM m_invitation_media
        WHERE invitation_id = $1 AND r2_status = 'stored' AND category <> 'video'
        ORDER BY sort_order ASC, id ASC`,
      [inv.id],
    );
    keys = allMedia.map((r) => r.r2_key);
  }
  const uniqueUrls: string[] = [];
  const seen = new Set<string>();
  for (const k of keys) {
    const u = publicUrl(k);
    if (!seen.has(u)) {
      seen.add(u);
      uniqueUrls.push(u);
    }
  }
  const nextConfig = { ...inv.config, photos: uniqueUrls.slice(0, 25) };
  await q(
    `UPDATE m_invitation SET config_json = $2, updated_on = CURRENT_TIMESTAMP WHERE id = $1`,
    [inv.id, JSON.stringify(nextConfig)],
  );
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const key = (searchParams.get('key') || '').trim();
  if (!key) return err('Missing manage key.', 400);

  const inv = await getInvitationByKey(key);
  if (!inv) return err('Invitation not found.', 404);

  const mediaRows = await q<MediaDbRow>(
    `SELECT id, invitation_id, category, serial_no, std_filename, orig_filename,
            r2_key, mime_type, file_bytes, sort_order, r2_status, r2_cleanup_on, created_on
       FROM m_invitation_media
      WHERE invitation_id = $1 AND r2_status <> 'deleted'
      ORDER BY category ASC, sort_order ASC, serial_no ASC`,
    [inv.id],
  );

  const sceneRows = await q<SceneDbRow>(
    `SELECT id, invitation_id, scene_id, slot_id, media_id, focal_x, focal_y, zoom_pct, sort_order
       FROM r_scene_media
      WHERE invitation_id = $1
      ORDER BY scene_id ASC, sort_order ASC, id ASC`,
    [inv.id],
  );

  const media = await Promise.all(mediaRows.map(mapMediaRow));
  const assignments = sceneRows.map(mapSceneRow);
  const templateProfile = getTemplatePhotoProfile(inv.template, inv.occasion);
  const r2CleanupDate = computeR2CleanupDate(inv.last_event_at || inv.event_at).toISOString();

  return json({
    invitation: {
      id: inv.id,
      publicUid: inv.public_uid,
      slug: inv.slug,
      occasion: inv.occasion,
      template: inv.template,
      eventTitle: inv.event_title || inv.config.names.join(' & '),
      status: inv.status,
    },
    media,
    assignments,
    templateProfile,
    r2CleanupDate,
    storageProvider: usingS3() ? 'r2' : 'local',
  });
}

export async function POST(req: Request) {
  if (!rateLimit(`media-upload:${clientIp(req)}`, 120, 3_600_000)) {
    return err('Too many uploads. Please wait a moment and try again.', 429);
  }

  const form = await req.formData().catch(() => null);
  if (!form) return err('Invalid multipart form data.', 400);

  const key = String(form.get('key') || '').trim();
  const draftUid = String(form.get('draftUid') || '').trim().replace(/[^A-Za-z0-9_-]/g, '');
  const category = String(form.get('category') || '').trim();
  const replaceMediaId = String(form.get('replaceMediaId') || '').trim();
  const serialHint = Math.max(1, Math.min(999, Number(form.get('serialNo') || 1) || 1));
  const file = form.get('file');

  if (!key && !draftUid) return err('Missing manage key or draft session.', 400);
  if (!isPhotoCategory(category)) return err('Invalid photo category.', 400);
  if (!(file instanceof File)) return err('No image file received.', 400);
  if (file.size === 0) return err('The selected file is empty.', 400);
  if (file.size > MAX_BYTES) return err('Photo is too large. Maximum size is 8 MB per image.', 400);

  const input = Buffer.from(await file.arrayBuffer());
  const magic = detectImageMagic(input);
  if (!magic.ok) {
    return err('Unsupported file format. Please upload a JPG, PNG, WebP, or AVIF image.', 400);
  }

  // Draft mode (before the invitation is saved on /create):
  // Stores directly to R2 / local storage with standardized category serial filename under the signed-in user.
  if (!key && draftUid) {
    const user = await getSessionUser();
    if (!user) return err('Please sign in to upload photos.', 401);
    const origFilename = (file.name || `photo.${magic.mime.split('/')[1] || 'jpg'}`).slice(0, 250);
    const stdFilename = formatSerialFilename(category, serialHint, origFilename);
    const r2Key = buildR2MediaKey(user?.id || 'draft', draftUid, category, stdFilename);
    await putObject(r2Key, input, magic.mime);
    const url = await presignGet(r2Key, 900);
    return json(
      {
        media: {
          id: replaceMediaId || `draft-${category}-${serialHint}-${Date.now()}`,
          category,
          serialNo: serialHint,
          stdFilename,
          origFilename,
          r2Key,
          url,
          publicUrl: publicUrl(r2Key),
          mimeType: magic.mime,
          fileBytes: input.length,
          sortOrder: serialHint - 1,
          r2Status: 'stored',
          r2CleanupOn: null,
          createdOn: new Date().toISOString(),
        },
      },
      201,
    );
  }

  const inv = await getInvitationByKey(key);
  if (!inv) return err('Invitation not found.', 404);
  if (inv.status === 'EXPIRED') return err('This invitation has expired and cannot accept uploads.', 410);

  const profile = getTemplatePhotoProfile(inv.template, inv.occasion);
  const spec = PHOTO_CATEGORY_MAP[category];
  const maxAllowed = profile.maxPerCategory[category] ?? spec.max;

  let existingReplace: MediaDbRow | null = null;
  if (replaceMediaId) {
    existingReplace = await one<MediaDbRow>(
      `SELECT id, invitation_id, category, serial_no, std_filename, orig_filename,
              r2_key, mime_type, file_bytes, sort_order, r2_status, r2_cleanup_on, created_on
         FROM m_invitation_media
        WHERE id = $1 AND invitation_id = $2 AND category = $3 AND r2_status <> 'deleted'`,
      [replaceMediaId, inv.id, category],
    );
    if (!existingReplace) return err('Photo to replace was not found in this category.', 404);
  } else {
    const countRow = await one<{ cnt: string }>(
      `SELECT COUNT(*) AS cnt
         FROM m_invitation_media
        WHERE invitation_id = $1 AND category = $2 AND r2_status <> 'deleted'`,
      [inv.id, category],
    );
    const currentCount = Number(countRow?.cnt ?? 0);
    if (currentCount >= maxAllowed) {
      return err(`Maximum ${maxAllowed} photos allowed for ${spec.label}. Delete or replace an existing photo first.`, 400);
    }
  }

  const serialRow = await one<{ next_serial: string }>(
    `SELECT COALESCE(MAX(serial_no), 0) + 1 AS next_serial
       FROM m_invitation_media
      WHERE invitation_id = $1 AND category = $2`,
    [inv.id, category],
  );
  const nextSerial = Number(serialRow?.next_serial ?? 1);
  const origFilename = (file.name || `photo.${magic.mime.split('/')[1] || 'jpg'}`).slice(0, 250);
  const stdFilename = formatSerialFilename(category, nextSerial, origFilename);
  const r2Key = buildR2MediaKey(inv.user_id, inv.public_uid || String(inv.id), category, stdFilename);
  const r2CleanupOn = computeR2CleanupDate(inv.last_event_at || inv.event_at);

  await putObject(r2Key, input, magic.mime);

  let savedRow: MediaDbRow | null = null;
  if (existingReplace) {
    await deleteObject(existingReplace.r2_key).catch(() => {});
    savedRow = await one<MediaDbRow>(
      `UPDATE m_invitation_media
          SET serial_no = $2,
              std_filename = $3,
              orig_filename = $4,
              r2_key = $5,
              mime_type = $6,
              file_bytes = $7,
              r2_status = 'stored',
              r2_cleanup_on = $8,
              updated_on = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING id, invitation_id, category, serial_no, std_filename, orig_filename,
                  r2_key, mime_type, file_bytes, sort_order, r2_status, r2_cleanup_on, created_on`,
      [existingReplace.id, nextSerial, stdFilename, origFilename, r2Key, magic.mime, input.length, r2CleanupOn],
    );
  } else {
    const sortRow = await one<{ next_sort: string }>(
      `SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_sort
         FROM m_invitation_media
        WHERE invitation_id = $1 AND category = $2 AND r2_status <> 'deleted'`,
      [inv.id, category],
    );
    const nextSort = Number(sortRow?.next_sort ?? 0);
    savedRow = await one<MediaDbRow>(
      `INSERT INTO m_invitation_media (
         invitation_id, category, serial_no, std_filename, orig_filename,
         r2_key, mime_type, file_bytes, sort_order, r2_status, r2_cleanup_on
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'stored',$10)
       RETURNING id, invitation_id, category, serial_no, std_filename, orig_filename,
                 r2_key, mime_type, file_bytes, sort_order, r2_status, r2_cleanup_on, created_on`,
      [inv.id, category, nextSerial, stdFilename, origFilename, r2Key, magic.mime, input.length, nextSort, r2CleanupOn],
    );
  }

  if (!savedRow) return err('Failed to save media record.', 500);
  await syncPhotosToConfig(inv);

  return json({ media: await mapMediaRow(savedRow) }, 201);
}

export async function PATCH(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return err('Invalid JSON body.', 400);

  const key = String(body.key || '').trim();
  const action = String(body.action || '').trim();
  if (!key) return err('Missing manage key.', 400);

  const inv = await getInvitationByKey(key);
  if (!inv) return err('Invitation not found.', 404);
  if (inv.status === 'EXPIRED') return err('This invitation has expired.', 410);

  const profile = getTemplatePhotoProfile(inv.template, inv.occasion);

  if (action === 'reorder') {
    const category = String(body.category || '').trim();
    const orderedIds: string[] = Array.isArray(body.orderedIds) ? body.orderedIds.map(String) : [];
    if (!isPhotoCategory(category) || orderedIds.length === 0) {
      return err('Provide a valid category and orderedIds array.', 400);
    }
    for (let i = 0; i < orderedIds.length; i++) {
      await q(
        `UPDATE m_invitation_media
            SET sort_order = $1, updated_on = CURRENT_TIMESTAMP
          WHERE id = $2 AND invitation_id = $3 AND category = $4`,
        [i, orderedIds[i], inv.id, category],
      );
    }
    await syncPhotosToConfig(inv);
    return json({ ok: true });
  }

  if (action === 'assign') {
    const sceneId = String(body.sceneId || '').trim();
    const mediaId = String(body.mediaId || '').trim();
    const focalX = Math.max(0, Math.min(100, Math.round(Number(body.focalX ?? 50))));
    const focalY = Math.max(0, Math.min(100, Math.round(Number(body.focalY ?? 50))));
    const zoomPct = Math.max(100, Math.min(200, Math.round(Number(body.zoomPct ?? 100))));

    const scene = profile.scenes.find((s) => s.sceneId === sceneId);
    if (!scene) return err('Scene not found for this template.', 400);

    const media = await one<MediaDbRow>(
      `SELECT id, invitation_id, category, serial_no, std_filename, orig_filename,
              r2_key, mime_type, file_bytes, sort_order, r2_status, r2_cleanup_on, created_on
         FROM m_invitation_media
        WHERE id = $1 AND invitation_id = $2 AND r2_status = 'stored'`,
      [mediaId, inv.id],
    );
    if (!media) return err('Selected photo not found.', 404);
    if (media.category !== scene.category) {
      return err(
        `Category mismatch: "${scene.title}" only accepts ${PHOTO_CATEGORY_MAP[scene.category].label}.`,
        400,
      );
    }

    if (!scene.allowMultiple) {
      await q(
        `DELETE FROM r_scene_media WHERE invitation_id = $1 AND scene_id = $2 AND slot_id = $3`,
        [inv.id, scene.sceneId, scene.slotId],
      );
    } else {
      const existing = await q<{ id: string; media_id: string }>(
        `SELECT id, media_id FROM r_scene_media WHERE invitation_id = $1 AND scene_id = $2 AND slot_id = $3`,
        [inv.id, scene.sceneId, scene.slotId],
      );
      const alreadyThere = existing.some((r) => String(r.media_id) === String(media.id));
      if (!alreadyThere && existing.length >= scene.maxAssigned) {
        return err(`"${scene.title}" supports at most ${scene.maxAssigned} assigned photos.`, 400);
      }
    }

    const existingRow = await one<SceneDbRow>(
      `SELECT id, invitation_id, scene_id, slot_id, media_id, focal_x, focal_y, zoom_pct, sort_order
         FROM r_scene_media
        WHERE invitation_id = $1 AND scene_id = $2 AND slot_id = $3 AND media_id = $4`,
      [inv.id, scene.sceneId, scene.slotId, media.id],
    );

    let saved: SceneDbRow | null = null;
    if (existingRow) {
      saved = await one<SceneDbRow>(
        `UPDATE r_scene_media
            SET focal_x = $2, focal_y = $3, zoom_pct = $4, updated_on = CURRENT_TIMESTAMP
          WHERE id = $1
          RETURNING id, invitation_id, scene_id, slot_id, media_id, focal_x, focal_y, zoom_pct, sort_order`,
        [existingRow.id, focalX, focalY, zoomPct],
      );
    } else {
      const sortRow = await one<{ next_sort: string }>(
        `SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_sort
           FROM r_scene_media
          WHERE invitation_id = $1 AND scene_id = $2 AND slot_id = $3`,
        [inv.id, scene.sceneId, scene.slotId],
      );
      saved = await one<SceneDbRow>(
        `INSERT INTO r_scene_media (invitation_id, scene_id, slot_id, media_id, focal_x, focal_y, zoom_pct, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING id, invitation_id, scene_id, slot_id, media_id, focal_x, focal_y, zoom_pct, sort_order`,
        [inv.id, scene.sceneId, scene.slotId, media.id, focalX, focalY, zoomPct, Number(sortRow?.next_sort ?? 0)],
      );
    }

    await syncPhotosToConfig(inv);
    return json({ assignment: saved ? mapSceneRow(saved) : null });
  }

  if (action === 'remove_assignment') {
    const assignmentId = body.assignmentId ? String(body.assignmentId) : '';
    const sceneId = body.sceneId ? String(body.sceneId) : '';
    const mediaId = body.mediaId ? String(body.mediaId) : '';

    if (assignmentId) {
      await q(`DELETE FROM r_scene_media WHERE id = $1 AND invitation_id = $2`, [assignmentId, inv.id]);
    } else if (sceneId && mediaId) {
      await q(
        `DELETE FROM r_scene_media WHERE invitation_id = $1 AND scene_id = $2 AND media_id = $3`,
        [inv.id, sceneId, mediaId],
      );
    } else {
      return err('Provide assignmentId or sceneId + mediaId.', 400);
    }
    await syncPhotosToConfig(inv);
    return json({ ok: true });
  }

  if (action === 'auto_assign') {
    const activeMedia = await q<{ id: string; category: string; sort_order: number }>(
      `SELECT id, category, sort_order
         FROM m_invitation_media
        WHERE invitation_id = $1 AND r2_status = 'stored'
        ORDER BY sort_order ASC, serial_no ASC`,
      [inv.id],
    );
    const suggestions = suggestSceneAssignments(
      profile,
      activeMedia.map((m) => ({ id: String(m.id), category: m.category, sortOrder: Number(m.sort_order) })),
    );
    await q(`DELETE FROM r_scene_media WHERE invitation_id = $1`, [inv.id]);
    const inserted: SceneDbRow[] = [];
    for (const s of suggestions) {
      const row = await one<SceneDbRow>(
        `INSERT INTO r_scene_media (invitation_id, scene_id, slot_id, media_id, focal_x, focal_y, zoom_pct, sort_order)
         VALUES ($1,$2,$3,$4,50,50,100,$5)
         RETURNING id, invitation_id, scene_id, slot_id, media_id, focal_x, focal_y, zoom_pct, sort_order`,
        [inv.id, s.sceneId, s.slotId, s.mediaId, s.sortOrder],
      );
      if (row) inserted.push(row);
    }
    await syncPhotosToConfig(inv);
    return json({ assignments: inserted.map(mapSceneRow) });
  }

  return err('Unknown PATCH action.', 400);
}

export async function DELETE(req: Request) {
  let key = '';
  let mediaId = '';

  const { searchParams } = new URL(req.url);
  if (searchParams.get('key')) key = searchParams.get('key')!.trim();
  if (searchParams.get('mediaId')) mediaId = searchParams.get('mediaId')!.trim();

  if (!key || !mediaId) {
    const body = await req.json().catch(() => null);
    if (body && typeof body === 'object') {
      key = String(body.key || key).trim();
      mediaId = String(body.mediaId || mediaId).trim();
    }
  }

  if (!key || !mediaId) return err('Missing manage key or mediaId.', 400);

  const inv = await getInvitationByKey(key);
  if (!inv) return err('Invitation not found.', 404);

  const existing = await one<{ id: string; r2_key: string }>(
    `SELECT id, r2_key FROM m_invitation_media WHERE id = $1 AND invitation_id = $2`,
    [mediaId, inv.id],
  );
  if (!existing) return err('Photo not found.', 404);

  await deleteObject(existing.r2_key).catch(() => {});
  await q(`DELETE FROM m_invitation_media WHERE id = $1`, [existing.id]);
  await syncPhotosToConfig(inv);

  return json({ ok: true, deletedId: String(existing.id) });
}
