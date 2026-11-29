import { getGuestByCode, getInvitationBySlug, q } from '@/lib/db';
import { effectivePlan } from '@/lib/plans';
import { clientIp, err, json, rateLimit } from '@/lib/util';

const TYPES = ['opened', 'video', 'calendar', 'map', 'rsvp'];

/** Body: { slug, g?, type }. Records what a guest did on the invitation. */
export async function POST(req: Request) {
  if (!rateLimit(`track:${clientIp(req)}`, 120, 3_600_000)) return json({ ok: true });
  const body = await req.json().catch(() => null);
  if (!body || !TYPES.includes(body.type)) return err('Bad event');
  const inv = await getInvitationBySlug(String(body.slug || ''));
  if (!inv) return err('Not found', 404);
  const guest = body.g && effectivePlan(inv.plan).personalLinks ? await getGuestByCode(inv.id, String(body.g)) : null;
  const ua = (req.headers.get('user-agent') || '').slice(0, 60);
  const device = /iphone|android|mobile/i.test(ua) ? 'phone' : 'desktop';
  await q('INSERT INTO events (invitation_id, guest_id, type, ua) VALUES ($1,$2,$3,$4)', [inv.id, guest?.id ?? null, body.type, device]);
  return json({ ok: true });
}
