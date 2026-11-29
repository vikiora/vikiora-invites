import { q } from '@/lib/db';
import { deleteInvitation } from '@/lib/service';
import type { InvitationRow } from '@/lib/types';

const KEEP_DAYS = 90; // from the Master Brief: delete files 90 days after the event

/**
 * Daily job. Deletes invitations, guest data and files 90 days after the event.
 * Call it with the header "Authorization: Bearer <CRON_SECRET>". Vercel Cron sends this header itself.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new Response('CRON_SECRET is not set', { status: 503 });
  if (req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 });
  const old = await q<InvitationRow>(`SELECT * FROM invitations WHERE event_at < now() - ($1 || ' days')::interval LIMIT 200`, [String(KEEP_DAYS)]);
  for (const row of old) await deleteInvitation(row);
  return Response.json({ deleted: old.length });
}
