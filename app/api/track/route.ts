import { getGuestByCode, getInvitationBySlug, q } from '@/lib/db';
import { effectivePlan } from '@/lib/plans';
import { clientIp, err, json, rateLimit } from '@/lib/util';

const TYPES = ['opened', 'video', 'calendar', 'map', 'rsvp'];

/**
 * Body: { slug, g?, type }.
 * Updates view_count on m_invitation and open_count/last_opened_on on r_invitation_guest
 * (zero event-log row bloat on Neon Free Tier).
 */
export async function POST(req: Request) {
  if (!rateLimit(`track:${clientIp(req)}`, 120, 3_600_000)) return json({ ok: true });
  const body = await req.json().catch(() => null);
  if (!body || !TYPES.includes(body.type)) return err('Bad event');
  const inv = await getInvitationBySlug(String(body.slug || ''));
  if (!inv) return err('Not found', 404);

  if (body.type === 'opened') {
    await q('UPDATE m_invitation SET view_count = view_count + 1 WHERE id = $1', [inv.id]);
    const guest = body.g && effectivePlan(inv.plan).personalLinks ? await getGuestByCode(inv.id, String(body.g)) : null;
    if (guest) {
      await q(
        `UPDATE r_invitation_guest
            SET open_count = open_count + 1, last_opened_on = CURRENT_TIMESTAMP, updated_on = CURRENT_TIMESTAMP
          WHERE id = $1 AND invitation_id = $2`,
        [guest.id, inv.id],
      );
    }
  }
  return json({ ok: true });
}
