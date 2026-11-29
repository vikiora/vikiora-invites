import { runInvitationExpiryCleanup } from '@/lib/service';

/**
 * Daily Privacy-First Cleanup Job.
 * Purges S3 media prefixes (invites/{inviteId}/) and wipes all PII/guest/RSVP records
 * for invitations past their `expires_at` date, preserving only `event_title` + `status = 'EXPIRED'`.
 * Call with header "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new Response('CRON_SECRET is not set', { status: 503 });
  if (req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 });
  const result = await runInvitationExpiryCleanup();
  return Response.json({ deleted: result.expired, expired: result.expired, ids: result.ids });
}
