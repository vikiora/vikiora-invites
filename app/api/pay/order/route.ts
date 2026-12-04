import { randomUUID } from 'crypto';
import { getInvitationByKey, q } from '@/lib/db';
import {
  PAYMENTS_DISABLED_MSG,
  calculateInvitationTotal,
  isPricingEnabled,
  resolveStoragePlanId,
} from '@/lib/plans';
import { getTemplate } from '@/lib/templates';
import { createRazorpayOrder, paymentMode } from '@/lib/payments';
import { err, json, clientIp, rateLimit } from '@/lib/util';
import type { InviteAddons } from '@/lib/types';

/**
 * POST /api/pay/order
 * Body: { key, addons?: { extraPhotos?, guestList?, videoBundle? } }
 * Computes the exact one-time price on the server from the selected template's price + optional add-ons.
 */
export async function POST(req: Request) {
  if (!isPricingEnabled()) return err(PAYMENTS_DISABLED_MSG, 503);
  if (!rateLimit(`order:${clientIp(req)}`, 30, 3_600_000)) return err('Too many attempts.', 429);
  const body = await req.json().catch(() => null);
  const inv = body?.key ? await getInvitationByKey(String(body.key)) : null;
  if (!inv) return err('Not found', 404);

  const tpl = getTemplate(inv.config.template);
  const templatePriceInr = tpl?.priceInr ?? 149;

  const existingAddons: InviteAddons = inv.config.addons ?? {};
  const requestedAddons: InviteAddons = body?.addons && typeof body.addons === 'object'
    ? {
        extraPhotos: Boolean(body.addons.extraPhotos || existingAddons.extraPhotos),
        guestList: Boolean(body.addons.guestList || existingAddons.guestList),
        videoBundle: Boolean(body.addons.videoBundle || existingAddons.videoBundle),
        ...(typeof body.addons.videoTemplateId === 'string' && body.addons.videoTemplateId.trim()
          ? { videoTemplateId: body.addons.videoTemplateId.trim().slice(0, 80) }
          : existingAddons.videoTemplateId
            ? { videoTemplateId: existingAddons.videoTemplateId }
            : {}),
      }
    : existingAddons;

  const currentTotals = calculateInvitationTotal({ templatePriceInr, addons: existingAddons });
  const nextTotals = calculateInvitationTotal({ templatePriceInr, addons: requestedAddons });

  // First-time purchase pays full template + selected add-ons; later add-on purchases pay only the delta
  const rupees = inv.plan === 'free'
    ? nextTotals.total
    : Math.max(0, nextTotals.total - currentTotals.total);

  if (rupees <= 0) return err('Nothing to pay — all selected items are already unlocked.');

  const mode = paymentMode();
  if (mode === 'off') return err('Payments are not switched on yet.', 503);

  const storagePlan = resolveStoragePlanId(requestedAddons);
  const guid = randomUUID();
  const txType = inv.plan === 'free' ? 'pass_purchase' : 'addon_purchase';
  const amountPaise = rupees * 100;

  // Persist requested add-ons in config_json so they take effect immediately upon payment verification
  const updatedConfig = { ...inv.config, addons: requestedAddons };
  await q(
    `UPDATE m_invitation SET config_json = $1::jsonb, updated_on = CURRENT_TIMESTAMP WHERE id = $2`,
    [JSON.stringify(updatedConfig), inv.id],
  );

  if (mode === 'mock') {
    await q(
      `INSERT INTO t_payment (user_id, invitation_id, guid, plan, payment_provider, transaction_type, payment_status, amount, received_amount, currency_code, attempts)
       VALUES ($1,$2,$3,$4,'mock',$5,'pending',$6,0.00,'INR',1)`,
      [inv.user_id ?? null, inv.id, guid, storagePlan, txType, rupees.toFixed(2)],
    );
    return json({ mode, paymentId: guid, guid, amount: rupees, breakdown: nextTotals });
  }

  const order = await createRazorpayOrder(amountPaise, guid);
  await q(
    `INSERT INTO t_payment (user_id, invitation_id, guid, plan, payment_provider, transaction_type, payment_status, amount, received_amount, currency_code, payment_provider_ref, attempts)
     VALUES ($1,$2,$3,$4,'razorpay',$5,'pending',$6,0.00,'INR',$7,1)`,
    [inv.user_id ?? null, inv.id, guid, storagePlan, txType, rupees.toFixed(2), order.id],
  );
  return json({
    mode,
    guid,
    orderId: order.id,
    keyId: process.env.RAZORPAY_KEY_ID,
    amount: amountPaise,
    label: `${tpl?.name || 'Invitation'} (₹${rupees})`,
    breakdown: nextTotals,
  });
}
