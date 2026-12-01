import { getInvitationByKey, q } from '@/lib/db';
import { effectivePlan } from '@/lib/plans';
import { normalizeWhatsAppNumber } from '@/lib/guest-utils';
import { err, guestCode, json } from '@/lib/util';

/**
 * Add or update guests in r_invitation_guest.
 * Body: { key, consent: true, mode?: 'skip' | 'update', guests: [{ guestName|name, whatsappNumber|phone, sideGroup|relationship?, customNote? }] }
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const inv = body?.key ? await getInvitationByKey(String(body.key)) : null;
  if (!inv) return err('Not found', 404);
  const plan = effectivePlan(inv.plan);
  if (plan.maxGuests === 0) return err('Upgrade your Event Pass to add a guest list.', 402);
  if (body.consent !== true) return err("Please confirm you have the guests' permission to contact them.");

  const mode: 'skip' | 'update' = body.mode === 'update' ? 'update' : 'skip';
  const incoming = (Array.isArray(body.guests) ? body.guests : []).slice(0, 750);

  const rows: { name: string; relationship: string | null; phone: string | null; customNote: string | null }[] = [];
  for (const g of incoming) {
    const rawName = typeof g?.guestName === 'string' ? g.guestName : typeof g?.name === 'string' ? g.name : '';
    const name = rawName.replace(/\s+/g, ' ').trim().slice(0, 100);
    if (!name) continue;
    const rawPhone = typeof g?.whatsappNumber === 'string' ? g.whatsappNumber : typeof g?.phone === 'string' ? g.phone : '';
    const { normalized } = normalizeWhatsAppNumber(rawPhone);
    const rawGroup = typeof g?.sideGroup === 'string' ? g.sideGroup : typeof g?.relationship === 'string' ? g.relationship : '';
    const relationship = rawGroup.replace(/\s+/g, ' ').trim().slice(0, 60) || null;
    const rawNote = typeof g?.customNote === 'string' ? g.customNote : '';
    const customNote = rawNote.replace(/\s+/g, ' ').trim().slice(0, 200) || null;
    rows.push({ name, relationship, phone: normalized || null, customNote });
  }
  if (!rows.length) return err('No guests to add.');

  const existing = await q<{ id: string; phone: string | null }>(
    'SELECT id, whatsapp_number AS phone FROM r_invitation_guest WHERE invitation_id=$1 AND is_unlisted=0',
    [inv.id],
  );
  const byPhone = new Map<string, string>();
  for (const ex of existing) {
    if (ex.phone) byPhone.set(ex.phone, String(ex.id));
  }

  const toInsert: typeof rows = [];
  const toUpdate: { id: string; row: (typeof rows)[number] }[] = [];
  let skipped = 0;

  for (const r of rows) {
    const dupId = r.phone ? byPhone.get(r.phone) : undefined;
    if (dupId) {
      if (mode === 'update') toUpdate.push({ id: dupId, row: r });
      else skipped++;
    } else {
      toInsert.push(r);
      if (r.phone) byPhone.set(r.phone, 'pending');
    }
  }

  if (existing.length + toInsert.length > plan.maxGuests) {
    return err(
      `Your ${plan.name} allows up to ${plan.maxGuests} guests. You currently have ${existing.length} and are adding ${toInsert.length}.`,
      402,
    );
  }

  for (const r of toInsert) {
    await q(
      `INSERT INTO r_invitation_guest (invitation_id, guest_name, side_group, whatsapp_number, custom_note, invite_code, is_unlisted)
       VALUES ($1,$2,$3,$4,$5,$6,0)`,
      [inv.id, r.name, r.relationship, r.phone, r.customNote, guestCode()],
    );
  }
  for (const u of toUpdate) {
    await q(
      `UPDATE r_invitation_guest
          SET guest_name=$2, side_group=$3, custom_note=$4, updated_on=CURRENT_TIMESTAMP
        WHERE id=$1 AND invitation_id=$5`,
      [u.id, u.row.name, u.row.relationship, u.row.customNote, inv.id],
    );
  }

  await q('UPDATE m_invitation SET consent_on = COALESCE(consent_on, CURRENT_TIMESTAMP), updated_on = CURRENT_TIMESTAMP WHERE id=$1', [inv.id]);
  return json({ added: toInsert.length, updated: toUpdate.length, skipped });
}

/** Inline edit a single guest row. */
export async function PUT(req: Request) {
  const body = await req.json().catch(() => null);
  const inv = body?.key ? await getInvitationByKey(String(body.key)) : null;
  if (!inv) return err('Not found', 404);
  const guestId = typeof body?.guestId === 'string' || typeof body?.guestId === 'number' ? String(body.guestId).trim() : '';
  if (!guestId) return err('Missing guestId.');

  const name = (typeof body?.guestName === 'string' ? body.guestName : '').replace(/\s+/g, ' ').trim().slice(0, 100);
  if (!name) return err('Guest name is required.');
  const { normalized } = normalizeWhatsAppNumber(typeof body?.whatsappNumber === 'string' ? body.whatsappNumber : '');
  const sideGroup = (typeof body?.sideGroup === 'string' ? body.sideGroup : '').replace(/\s+/g, ' ').trim().slice(0, 60) || null;
  const customNote = (typeof body?.customNote === 'string' ? body.customNote : '').replace(/\s+/g, ' ').trim().slice(0, 200) || null;

  await q(
    `UPDATE r_invitation_guest
        SET guest_name=$2, whatsapp_number=$3, side_group=$4, custom_note=$5, updated_on=CURRENT_TIMESTAMP
      WHERE id=$1 AND invitation_id=$6`,
    [guestId, name, normalized || null, sideGroup, customNote, inv.id],
  );
  return json({ ok: true });
}

/** Remove a guest. */
export async function DELETE(req: Request) {
  const body = await req.json().catch(() => null);
  const inv = body?.key ? await getInvitationByKey(String(body.key)) : null;
  if (!inv) return err('Not found', 404);
  await q('DELETE FROM r_invitation_guest WHERE id=$1 AND invitation_id=$2', [String(body.guestId), inv.id]);
  return json({ ok: true });
}
