import { runInvitationExpiryCleanup, runR2MediaCleanup } from '@/lib/service';

/**
 * Daily Privacy-First Cleanup Job.
 * 1. Purges S3/R2 media prefixes and wipes all PII/guest/RSVP records for invitations past `expires_on`.
 * 2. Runs strict 15-day post-wedding R2 media auto-cleanup (`m_invitation_media.r2_cleanup_on < NOW()`).
 * Call with header "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new Response('CRON_SECRET is not set', { status: 503 });
  if (req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 });
  const result = await runInvitationExpiryCleanup();
  const r2 = await runR2MediaCleanup();
  return Response.json({
    deleted: result.expired,
    expired: result.expired,
    ids: result.ids,
    r2MediaDeleted: r2.deleted,
    r2MediaIds: r2.ids,
  });
}
