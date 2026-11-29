import { getInvitationByKey, getInvitationBySlug, q } from '@/lib/db';
import { runInvitationExpiryCleanup } from '@/lib/service';
import { err, json } from '@/lib/util';

/**
 * Developer test endpoint: immediately forces expiry on an invitation (by manageKey or slug)
 * and runs `runInvitationExpiryCleanup()` so you can test Active -> Expired without waiting 15-45 days.
 */
export async function POST(req: Request) {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEV_SIMULATE_EXPIRY !== 'true') {
    // Allow when running locally on localhost even under `next start`
    const host = req.headers.get('host') || '';
    if (!/^localhost(:\d+)?$|^127\.0\.0\.1(:\d+)?$/i.test(host)) {
      return err('Developer expiry simulation is disabled in production.', 403);
    }
  }
  const body = await req.json().catch(() => ({}));
  const inv = body?.key
    ? await getInvitationByKey(String(body.key))
    : body?.slug
      ? await getInvitationBySlug(String(body.slug))
      : null;

  if (inv) {
    await q(`UPDATE invitations SET expires_at = now() - interval '1 minute' WHERE id=$1`, [inv.id]);
  }
  const result = await runInvitationExpiryCleanup();
  return json({ ok: true, expired: result.expired, slug: inv?.slug ?? null });
}
