import { randomUUID } from 'crypto';
import { getInvitationByKey, q } from '@/lib/db';
import { PAYMENTS_DISABLED_MSG, PLAN_ORDER, isPlanId, isPricingEnabled, planPrice, upgradePrice } from '@/lib/plans';
import { createRazorpayOrder, paymentMode } from '@/lib/payments';
import { err, json, clientIp, rateLimit } from '@/lib/util';

/** Body: { key, plan }. The amount is always worked out here on the server. */
export async function POST(req: Request) {
  if (!isPricingEnabled()) return err(PAYMENTS_DISABLED_MSG, 503);
  if (!rateLimit(`order:${clientIp(req)}`, 30, 3_600_000)) return err('Too many attempts.', 429);
  const body = await req.json().catch(() => null);
  const inv = body?.key ? await getInvitationByKey(String(body.key)) : null;
  if (!inv) return err('Not found', 404);
  if (!isPlanId(body.plan) || body.plan === 'free') return err('Choose a plan.');
  if (PLAN_ORDER.indexOf(body.plan) <= PLAN_ORDER.indexOf(inv.plan)) return err('You already have this plan or a higher one.');
  const rupees = upgradePrice(inv.plan, body.plan, inv.occasion);
  if (rupees <= 0) return err('Nothing to pay.');
  const mode = paymentMode();
  if (mode === 'off') return err('Payments are not switched on yet.', 503);

  const guid = randomUUID();
  const txType = inv.plan === 'free' ? 'pass_purchase' : 'pass_upgrade';
  const amountPaise = rupees * 100;

  if (mode === 'mock') {
    await q(
      `INSERT INTO t_payment (user_id, invitation_id, guid, plan, payment_provider, transaction_type, payment_status, amount, received_amount, currency_code, attempts)
       VALUES ($1,$2,$3,$4,'mock',$5,'pending',$6,0.00,'INR',1)`,
      [inv.user_id ?? null, inv.id, guid, body.plan, txType, rupees.toFixed(2)],
    );
    return json({ mode, paymentId: guid, guid, amount: rupees });
  }

  const order = await createRazorpayOrder(amountPaise, guid);
  await q(
    `INSERT INTO t_payment (user_id, invitation_id, guid, plan, payment_provider, transaction_type, payment_status, amount, received_amount, currency_code, payment_provider_ref, attempts)
     VALUES ($1,$2,$3,$4,'razorpay',$5,'pending',$6,0.00,'INR',$7,1)`,
    [inv.user_id ?? null, inv.id, guid, body.plan, txType, rupees.toFixed(2), order.id],
  );
  return json({
    mode,
    guid,
    orderId: order.id,
    keyId: process.env.RAZORPAY_KEY_ID,
    amount: amountPaise,
    label: `${body.plan} plan (${planPrice(body.plan, inv.occasion)})`,
  });
}
