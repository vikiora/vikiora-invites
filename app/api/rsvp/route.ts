import { getGuestByCode, getInvitationBySlug, q } from '@/lib/db';
import { isInvitationExpired } from '@/lib/expiry';
import { effectivePlan } from '@/lib/plans';
import { clientIp, err, json, rateLimit } from '@/lib/util';

/** Body: { slug, g?: guestCode, name?, reply: 'yes'|'no'|'maybe', people?, note? } */
export async function POST(req: Request) {
  if (!rateLimit(`rsvp:${clientIp(req)}`, 30, 3_600_000)) return err('Too many replies. Please try later.', 429);
  const body = await req.json().catch(() => null);
  const inv = body?.slug ? await getInvitationBySlug(String(body.slug)) : null;
  if (!inv) return err('Not found', 404);
  if (isInvitationExpired(inv)) return err('This celebration has concluded. RSVPs are closed.', 410);
  const plan = effectivePlan(inv.plan);
  if (!plan.rsvp) return err('RSVP is not enabled for this invitation.', 403);
  const reply = ['yes', 'no', 'maybe'].includes(body.reply) ? (body.reply as string) : null;
  if (!reply) return err('Choose a reply.');
  const guest = body.g && plan.personalLinks ? await getGuestByCode(inv.id, String(body.g)) : null;
  const name = (guest?.name || (typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '')).trim();
  if (!name) return err('Enter your name.');
  const people = reply === 'no' ? 0 : Math.min(10, Math.max(1, Math.floor(Number(body.people) || 1)));
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) || null : null;

  if (guest) {
    await q(
      `UPDATE r_invitation_guest
          SET reply_status = $2, headcount = $3, rsvp_note = $4, rsvp_on = CURRENT_TIMESTAMP, updated_on = CURRENT_TIMESTAMP
        WHERE id = $1 AND invitation_id = $5`,
      [guest.id, reply, people, note, inv.id],
    );
  } else {
    await q(
      `INSERT INTO r_invitation_guest (invitation_id, guest_name, is_unlisted, reply_status, headcount, rsvp_note, rsvp_on)
       VALUES ($1, $2, 1, $3, $4, $5, CURRENT_TIMESTAMP)`,
      [inv.id, name, reply, people, note],
    );
  }
  return json({ ok: true });
}
