import { getInvitationByKey, q } from '@/lib/db';
import { effectivePlan } from '@/lib/plans';
import { err, guestCode, id, json, normalizePhone } from '@/lib/util';

/** Add guests. Body: { key, consent: true, guests: [{ name, relationship?, phone? }] } */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const inv = body?.key ? await getInvitationByKey(String(body.key)) : null;
  if (!inv) return err('Not found', 404);
  const plan = effectivePlan(inv.plan);
  if (plan.maxGuests === 0) return err('Upgrade to a paid plan to add a guest list.', 402);
  if (body.consent !== true) return err('Please confirm you have the guests\' permission to contact them.');
  const incoming = (Array.isArray(body.guests) ? body.guests : []).slice(0, 750);
  const rows: { name: string; relationship: string | null; phone: string | null }[] = [];
  for (const g of incoming) {
    const name = typeof g?.name === 'string' ? g.name.trim().slice(0, 80) : '';
    if (!name) continue;
    rows.push({
      name,
      relationship: typeof g.relationship === 'string' ? g.relationship.trim().slice(0, 60) || null : null,
      phone: normalizePhone(g.phone),
    });
  }
  if (!rows.length) return err('No guests to add.');
  const [{ n }] = await q<{ n: string }>('SELECT count(*) AS n FROM guests WHERE invitation_id=$1', [inv.id]);
  if (Number(n) + rows.length > plan.maxGuests) {
    return err(`Your ${plan.name} plan allows ${plan.maxGuests} guests. You have ${n} and are adding ${rows.length}.`, 402);
  }
  for (const r of rows) {
    await q('INSERT INTO guests (id, invitation_id, name, relationship, phone, code) VALUES ($1,$2,$3,$4,$5,$6)', [
      id(12), inv.id, r.name, r.relationship, r.phone, guestCode(),
    ]);
  }
  await q('UPDATE invitations SET consent_at = COALESCE(consent_at, now()) WHERE id=$1', [inv.id]);
  return json({ added: rows.length });
}

/** Remove a guest. Body: { key, guestId } */
export async function DELETE(req: Request) {
  const body = await req.json().catch(() => null);
  const inv = body?.key ? await getInvitationByKey(String(body.key)) : null;
  if (!inv) return err('Not found', 404);
  await q('DELETE FROM guests WHERE id=$1 AND invitation_id=$2', [String(body.guestId), inv.id]);
  return json({ ok: true });
}
