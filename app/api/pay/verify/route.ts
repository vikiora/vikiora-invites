import { one, q } from '@/lib/db';
import { applyPlan } from '@/lib/service';
import { verifyCheckoutSignature } from '@/lib/payments';
import { PAYMENTS_DISABLED_MSG, isPricingEnabled } from '@/lib/plans';
import { err, json } from '@/lib/util';
import type { PlanId } from '@/lib/types';

/** Body: { orderId, paymentId, signature } from Razorpay Checkout. The plan unlocks only if the signature is genuine. */
export async function POST(req: Request) {
  if (!isPricingEnabled()) return err(PAYMENTS_DISABLED_MSG, 503);
  const b = await req.json().catch(() => null);
  if (!b?.orderId || !b?.paymentId || !b?.signature) return err('Missing payment details.');
  if (!verifyCheckoutSignature(String(b.orderId), String(b.paymentId), String(b.signature))) return err('Payment could not be verified.', 400);
  const pay = await one<{ id: string; invitation_id: string; plan: PlanId; payment_status: string; metadata_json: any }>(
    'SELECT id, invitation_id, plan, payment_status, metadata_json FROM t_payment WHERE payment_provider_ref = $1',
    [String(b.orderId)],
  );
  if (!pay) return err('Unknown order.', 404);
  if (pay.payment_status !== 'approved') {
    await q(
      `UPDATE t_payment
          SET payment_status = 'approved', received_amount = amount, updated_on = CURRENT_TIMESTAMP
        WHERE id = $1`,
      [pay.id],
    );
    const meta = typeof pay.metadata_json === 'string' ? JSON.parse(pay.metadata_json) : pay.metadata_json;
    await applyPlan(pay.invitation_id, pay.plan, meta?.addons ?? null);
  }
  return json({ ok: true });
}
