import { getInvitationByKey, q } from '@/lib/db';
import { isGuestListUnlocked, isPricingEnabled } from '@/lib/plans';
import { err, json } from '@/lib/util';

/**
 * Marks one or more guests as sent via manual personal WhatsApp (`wa.me`).
 * Core principle: No backend code ever sends WhatsApp messages automatically.
 * The host always taps Send manually in their own WhatsApp app.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const inv = body?.key ? await getInvitationByKey(String(body.key)) : null;
  if (!inv) return err('Not found', 404);
  if (isPricingEnabled() && (inv.plan === 'free' || !isGuestListUnlocked(inv.plan, inv.config.addons))) {
    return err('Complete payment with the Guest-List add-on before sending invitations.', 402);
  }

  const requestedIds: string[] = Array.isArray(body?.guestIds)
    ? body.guestIds.map(String).filter((x: string) => /^\d+$/.test(x))
    : body?.guestId && /^\d+$/.test(String(body.guestId))
      ? [String(body.guestId)]
      : [];

  if (!requestedIds.length) {
    return err('Select at least one guest to mark as sent.', 400);
  }

  for (const gid of requestedIds) {
    await q(
      `UPDATE r_invitation_guest
          SET sent_on = COALESCE(sent_on, CURRENT_TIMESTAMP),
              sent_via = 'wa_me',
              updated_on = CURRENT_TIMESTAMP
        WHERE id = $1 AND invitation_id = $2`,
      [gid, inv.id],
    );
  }

  return json({
    ok: true,
    mode: 'wa_me',
    markedCount: requestedIds.length,
    sentAt: new Date().toISOString(),
  });
}
