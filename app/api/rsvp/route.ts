import { getGuestByCode, getInvitationBySlug, q } from '@/lib/db';
import { effectivePlan } from '@/lib/plans';
import { clientIp, err, id, json, rateLimit } from '@/lib/util';

/** Body: { slug, g?: guestCode, name?, reply: 'yes'|'no'|'maybe', people?, note? } */
export async function POST(req: Request) {
  if (!rateLimit(`rsvp:${clientIp(req)}`, 30, 3_600_000)) return err('Too many replies. Please try later.', 429);
  const body = await req.json().catch(() => null);
  const inv = body?.slug ? await getInvitationBySlug(String(body.slug)) : null;
  if (!inv) return err('Not found', 404);
  const plan = effectivePlan(inv.plan);
  if (!plan.rsvp) return err('RSVP is not enabled for this invitation.', 403);
  const reply = ['yes', 'no', 'maybe'].includes(body.reply) ? (body.reply as string) : null;
  if (!reply) return err('Choose a reply.');
  const guest = body.g && plan.personalLinks ? await getGuestByCode(inv.id, String(body.g)) : null;
  const name = (guest?.name || (typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '')).trim();
  if (!name) return err('Enter your name.');
  const people = reply === 'no' ? 0 : Math.min(10, Math.max(1, Math.floor(Number(body.people) || 1)));
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) || null : null;
  if (guest) await q('DELETE FROM rsvps WHERE guest_id=$1', [guest.id]);
  await q('INSERT INTO rsvps (id, invitation_id, guest_id, name, reply, people, note) VALUES ($1,$2,$3,$4,$5,$6,$7)', [
    id(12), inv.id, guest?.id ?? null, name, reply, people, note,
  ]);
  return json({ ok: true });
}
