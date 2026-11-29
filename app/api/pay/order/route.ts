import { getInvitationByKey, q } from '@/lib/db';
import { PAYMENTS_DISABLED_MSG, PLAN_ORDER, isPlanId, isPricingEnabled, planPrice, upgradePrice } from '@/lib/plans';
import { createRazorpayOrder, paymentMode } from '@/lib/payments';
import { err, id, json, clientIp, rateLimit } from '@/lib/util';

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
  const paymentId = id(14);
  const amountPaise = rupees * 100;
  if (mode === 'mock') {
    await q(`INSERT INTO payments (id, invitation_id, plan, amount_paise, status) VALUES ($1,$2,$3,$4,'created')`, [paymentId, inv.id, body.plan, amountPaise]);
    return json({ mode, paymentId, amount: rupees });
  }
  const order = await createRazorpayOrder(amountPaise, paymentId);
  await q(`INSERT INTO payments (id, invitation_id, plan, amount_paise, gateway_order_id, status) VALUES ($1,$2,$3,$4,$5,'created')`, [
    paymentId, inv.id, body.plan, amountPaise, order.id,
  ]);
  return json({ mode, orderId: order.id, keyId: process.env.RAZORPAY_KEY_ID, amount: amountPaise, label: `${body.plan} plan (${planPrice(body.plan, inv.occasion)})` });
}
