import { getSessionUser } from '@/lib/auth';
import { getInvitationByKey, one, q } from '@/lib/db';
import { ADDON_CATALOG, effectivePlan, isGuestListUnlocked, isPricingEnabled } from '@/lib/plans';
import { clampHeadcount, normalizeWhatsAppNumber } from '@/lib/guest-utils';
import { err, guestCode, json } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function mapStatusToDb(raw: unknown): 'yes' | 'no' | 'maybe' | null {
  if (raw === 'attending' || raw === 'yes') return 'yes';
  if (raw === 'not_attending' || raw === 'no') return 'no';
  if (raw === 'maybe') return 'maybe';
  return null;
}

/**
 * GET /api/guests?key=...
 * Returns the live guest list + self-added guests for periodic/manual dashboard refresh.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const key = (searchParams.get('key') || '').trim();
  const inv = key ? await getInvitationByKey(key) : null;
  if (!inv) return err('Not found', 404);

  const rows = await q<any>(
    `SELECT id, guest_name AS name, side_group AS relationship, whatsapp_number AS phone,
            custom_note, COALESCE(max_headcount, 1) AS max_headcount,
            COALESCE(source, 'imported') AS source, is_unlisted,
            sent_on AS sent_at, sent_via, invite_code AS code,
            open_count AS opens, opened_at, last_opened_on AS last_open,
            reply_status AS reply, headcount AS people, rsvp_events,
            rsvp_note AS note, rsvp_source, rsvp_on AS responded_at,
            created_on AS created_at
       FROM r_invitation_guest
      WHERE invitation_id = $1
      ORDER BY created_on ASC, guest_name ASC`,
    [inv.id],
  );

  const redactCodes = isPricingEnabled() && inv.plan === 'free';
  const mapRow = (g: any) => ({
    id: String(g.id),
    name: g.name,
    relationship: g.relationship ?? null,
    phone: g.phone ?? null,
    customNote: g.custom_note ?? null,
    maxHeadcount: Number(g.max_headcount ?? 1),
    source: g.source || (Number(g.is_unlisted) === 1 ? 'self_added' : 'imported'),
    isUnlisted: Number(g.is_unlisted) === 1,
    code: redactCodes ? '' : (g.code || ''),
    sentAt: g.sent_at ? new Date(g.sent_at).toISOString() : null,
    sentVia: g.sent_via ?? null,
    opens: Number(g.opens ?? 0),
    openedAt: g.opened_at ? new Date(g.opened_at).toISOString() : null,
    lastOpen: g.last_open ? new Date(g.last_open).toISOString() : null,
    reply: g.reply ?? null,
    people: g.people !== null && g.people !== undefined ? Number(g.people) : null,
    rsvpEvents: Array.isArray(g.rsvp_events) ? g.rsvp_events : [],
    note: g.note ?? null,
    rsvpSource: g.rsvp_source ?? null,
    respondedAt: g.responded_at ? new Date(g.responded_at).toISOString() : null,
  });

  const all = rows.map(mapRow);
  const guests = all.filter((g) => !g.isUnlisted && g.source !== 'self_added');
  const selfAdded = all.filter((g) => g.isUnlisted || g.source === 'self_added');
  return json({ guests, selfAdded });
}

/**
 * POST /api/guests
 * Import or manually add guests in r_invitation_guest.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const inv = body?.key ? await getInvitationByKey(String(body.key)) : null;
  if (!inv) return err('Not found', 404);
  const isDraftPrep = isPricingEnabled() && inv.plan === 'free';
  const plan = effectivePlan(inv.plan);
  if (!isDraftPrep && (plan.maxGuests === 0 || (isPricingEnabled() && !isGuestListUnlocked(inv.plan, inv.config.addons)))) {
    return err('Complete payment with the Guest-List add-on to manage guests.', 402);
  }
  const maxAllowedGuests = isDraftPrep ? ADDON_CATALOG.guestList.maxGuests : plan.maxGuests;
  if (body.consent !== true) return err("Please confirm you have the guests' permission to contact them.");

  const mode: 'skip' | 'update' = body.mode === 'update' ? 'update' : 'skip';
  const defaultCountryCode =
    typeof body.defaultCountryCode === 'string' && /^\d{1,3}$/.test(body.defaultCountryCode.trim())
      ? body.defaultCountryCode.trim()
      : '91';
  const source: 'imported' | 'manual' = body.source === 'manual' ? 'manual' : 'imported';
  const incoming = (Array.isArray(body.guests) ? body.guests : []).slice(0, 1000);

  const rows: {
    name: string;
    relationship: string | null;
    phone: string | null;
    maxHeadcount: number;
    customNote: string | null;
  }[] = [];

  for (const g of incoming) {
    const rawName = typeof g?.guestName === 'string' ? g.guestName : typeof g?.name === 'string' ? g.name : '';
    const name = rawName.replace(/\s+/g, ' ').trim().slice(0, 100);
    if (!name) continue;
    const rawPhone = typeof g?.whatsappNumber === 'string' ? g.whatsappNumber : typeof g?.phone === 'string' ? g.phone : '';
    const { normalized, valid } = normalizeWhatsAppNumber(rawPhone, defaultCountryCode);
    const rawGroup = typeof g?.sideGroup === 'string' ? g.sideGroup : typeof g?.relationship === 'string' ? g.relationship : '';
    const relationship = rawGroup.replace(/\s+/g, ' ').trim().slice(0, 60) || null;
    const maxHeadcount = clampHeadcount(g?.maxHeadcount ?? g?.max_headcount, 1);
    const rawNote = typeof g?.customNote === 'string' ? g.customNote : '';
    const customNote = rawNote.replace(/\s+/g, ' ').trim().slice(0, 200) || null;
    rows.push({ name, relationship, phone: valid ? normalized : null, maxHeadcount, customNote });
  }
  if (!rows.length) return err('No guests to add.');

  const existing = await q<{ id: string; phone: string | null }>(
    'SELECT id, whatsapp_number AS phone FROM r_invitation_guest WHERE invitation_id=$1 AND is_unlisted=0',
    [inv.id],
  );
  const byPhone = new Map<string, string>();
  for (const ex of existing) {
    const digits = (ex.phone || '').replace(/\D/g, '');
    if (digits) byPhone.set(digits, String(ex.id));
  }

  const toInsert: typeof rows = [];
  const toUpdate: { id: string; row: (typeof rows)[number] }[] = [];
  let skipped = 0;

  for (const r of rows) {
    const dupId = r.phone ? byPhone.get(r.phone) : undefined;
    if (dupId) {
      if (mode === 'update' && dupId !== 'pending') toUpdate.push({ id: dupId, row: r });
      else skipped++;
    } else {
      toInsert.push(r);
      if (r.phone) byPhone.set(r.phone, 'pending');
    }
  }

  if (existing.length + toInsert.length > maxAllowedGuests) {
    return err(
      `Guest-List add-on allows up to ${maxAllowedGuests} guests. You currently have ${existing.length} and are adding ${toInsert.length}.`,
      402,
    );
  }

  for (const r of toInsert) {
    await q(
      `INSERT INTO r_invitation_guest (
         invitation_id, guest_name, side_group, whatsapp_number, max_headcount,
         custom_note, invite_code, source, is_unlisted
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,0)`,
      [inv.id, r.name, r.relationship, r.phone, r.maxHeadcount, r.customNote, guestCode(), source],
    );
  }
  for (const u of toUpdate) {
    await q(
      `UPDATE r_invitation_guest
          SET guest_name=$2, side_group=$3, max_headcount=$4, custom_note=$5, updated_on=CURRENT_TIMESTAMP
        WHERE id=$1 AND invitation_id=$6`,
      [u.id, u.row.name, u.row.relationship, u.row.maxHeadcount, u.row.customNote, inv.id],
    );
  }

  // Auto-sync guests with phone numbers into the host's Saved Guest Book for easy reuse on future invitations
  const sessionUser = await getSessionUser().catch(() => null);
  const ownerUserId = inv.user_id ?? sessionUser?.id ?? null;
  if (ownerUserId) {
    const syncList = [...toInsert, ...toUpdate.map((u) => u.row)].filter((r) => Boolean(r.phone));
    for (const r of syncList) {
      await q(
        `INSERT INTO m_guest_contact (user_id, guest_name, whatsapp_number, default_group, default_note, is_active)
         VALUES ($1, $2, $3, $4, $5, 1)
         ON CONFLICT (user_id, whatsapp_number)
         DO UPDATE SET
           guest_name = EXCLUDED.guest_name,
           default_group = COALESCE(EXCLUDED.default_group, m_guest_contact.default_group),
           default_note = COALESCE(EXCLUDED.default_note, m_guest_contact.default_note),
           is_active = 1,
           updated_on = CURRENT_TIMESTAMP`,
        [ownerUserId, r.name, r.phone, r.relationship, r.customNote],
      ).catch(() => {});
    }
  }

  await q(
    'UPDATE m_invitation SET consent_on = COALESCE(consent_on, CURRENT_TIMESTAMP), updated_on = CURRENT_TIMESTAMP WHERE id=$1',
    [inv.id],
  );
  return json({ added: toInsert.length, updated: toUpdate.length, skipped });
}

/**
 * PUT /api/guests
 * Supports:
 * - action: 'mark_rsvp' -> manually mark RSVP for a guest who replied on WhatsApp (rsvp_source='marked_by_host')
 * - action: 'approve_self_added' -> promote a self_added guest into the main guest list
 * - action: 'merge_self_added' -> copy self_added RSVP onto targetGuestId and remove duplicate
 * - default -> inline edit a guest's details
 */
export async function PUT(req: Request) {
  const body = await req.json().catch(() => null);
  const inv = body?.key ? await getInvitationByKey(String(body.key)) : null;
  if (!inv) return err('Not found', 404);
  const guestId = typeof body?.guestId === 'string' || typeof body?.guestId === 'number' ? String(body.guestId).trim() : '';
  if (!guestId || !/^\d+$/.test(guestId)) return err('Missing valid guestId.');

  const action = typeof body?.action === 'string' ? body.action : 'edit';

  if (action === 'mark_rsvp') {
    const dbStatus = mapStatusToDb(body.status ?? body.reply);
    if (!dbStatus) return err('Choose Attending, Maybe, or Not attending.', 400);
    const hc = dbStatus === 'no' ? 0 : clampHeadcount(body.headcount, 1);
    const events: string[] = Array.isArray(body.events)
      ? body.events.map((x: unknown) => String(x || '').trim().slice(0, 80)).filter(Boolean).slice(0, 10)
      : [];
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 450) || null : null;

    await q(
      `UPDATE r_invitation_guest
          SET reply_status = $2,
              headcount = $3,
              rsvp_events = $4::jsonb,
              rsvp_note = $5,
              rsvp_source = 'marked_by_host',
              rsvp_on = CURRENT_TIMESTAMP,
              updated_on = CURRENT_TIMESTAMP
        WHERE id = $1 AND invitation_id = $6`,
      [guestId, dbStatus, hc, JSON.stringify(events), note, inv.id],
    );
    return json({ ok: true });
  }

  if (action === 'approve_self_added') {
    await q(
      `UPDATE r_invitation_guest
          SET is_unlisted = 0,
              source = 'manual',
              invite_code = COALESCE(invite_code, $3),
              updated_on = CURRENT_TIMESTAMP
        WHERE id = $1 AND invitation_id = $2`,
      [guestId, inv.id, guestCode()],
    );
    return json({ ok: true });
  }

  if (action === 'merge_self_added') {
    const targetId = String(body?.targetGuestId || '').trim();
    if (!targetId || !/^\d+$/.test(targetId) || targetId === guestId) {
      return err('Select a valid existing guest to merge into.', 400);
    }
    const selfRow = await one<any>(
      `SELECT reply_status, headcount, rsvp_events, rsvp_note, rsvp_on
         FROM r_invitation_guest
        WHERE id = $1 AND invitation_id = $2`,
      [guestId, inv.id],
    );
    if (!selfRow) return err('Self-added guest not found.', 404);

    await q(
      `UPDATE r_invitation_guest
          SET reply_status = COALESCE($2, reply_status),
              headcount = COALESCE($3, headcount),
              rsvp_events = COALESCE($4::jsonb, rsvp_events),
              rsvp_note = COALESCE($5, rsvp_note),
              rsvp_source = 'web',
              rsvp_on = COALESCE($6, CURRENT_TIMESTAMP),
              updated_on = CURRENT_TIMESTAMP
        WHERE id = $1 AND invitation_id = $7`,
      [
        targetId,
        selfRow.reply_status,
        selfRow.headcount,
        selfRow.rsvp_events ? JSON.stringify(selfRow.rsvp_events) : null,
        selfRow.rsvp_note,
        selfRow.rsvp_on,
        inv.id,
      ],
    );
    await q(`DELETE FROM r_invitation_guest WHERE id = $1 AND invitation_id = $2`, [guestId, inv.id]);
    return json({ ok: true });
  }

  // Standard inline edit
  const name = (typeof body?.guestName === 'string' ? body.guestName : '').replace(/\s+/g, ' ').trim().slice(0, 100);
  if (!name) return err('Guest name is required.');
  const defaultCountryCode =
    typeof body.defaultCountryCode === 'string' && /^\d{1,3}$/.test(body.defaultCountryCode.trim())
      ? body.defaultCountryCode.trim()
      : '91';
  const { normalized, valid } = normalizeWhatsAppNumber(
    typeof body?.whatsappNumber === 'string' ? body.whatsappNumber : '',
    defaultCountryCode,
  );
  const sideGroup = (typeof body?.sideGroup === 'string' ? body.sideGroup : '').replace(/\s+/g, ' ').trim().slice(0, 60) || null;
  const maxHeadcount = clampHeadcount(body?.maxHeadcount, 1);
  const customNote = (typeof body?.customNote === 'string' ? body.customNote : '').replace(/\s+/g, ' ').trim().slice(0, 200) || null;

  await q(
    `UPDATE r_invitation_guest
        SET guest_name=$2, whatsapp_number=$3, side_group=$4, max_headcount=$5, custom_note=$6, updated_on=CURRENT_TIMESTAMP
      WHERE id=$1 AND invitation_id=$7`,
    [guestId, name, valid ? normalized : null, sideGroup, maxHeadcount, customNote, inv.id],
  );
  return json({ ok: true });
}

/** Remove a guest. */
export async function DELETE(req: Request) {
  const body = await req.json().catch(() => null);
  const inv = body?.key ? await getInvitationByKey(String(body.key)) : null;
  if (!inv) return err('Not found', 404);
  const guestId = String(body?.guestId || '').trim();
  if (!guestId || !/^\d+$/.test(guestId)) return err('Missing valid guestId.');
  await q('DELETE FROM r_invitation_guest WHERE id=$1 AND invitation_id=$2', [guestId, inv.id]);
  return json({ ok: true });
}
