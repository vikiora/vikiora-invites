import { one, q } from '@/lib/db';
import { applyPlan } from '@/lib/service';
import { paymentMode } from '@/lib/payments';
import { PAYMENTS_DISABLED_MSG, isPricingEnabled } from '@/lib/plans';
import { err, json } from '@/lib/util';
import type { PlanId } from '@/lib/types';

/** Test mode only: unlocks the plan without money. Returns 404 when real payments are on. */
export async function POST(req: Request) {
  if (!isPricingEnabled()) return err(PAYMENTS_DISABLED_MSG, 503);
  if (paymentMode() !== 'mock') return err('Not found', 404);
  const b = await req.json().catch(() => null);
  const pay = b?.paymentId
    ? await one<{ id: string; invitation_id: string; plan: PlanId; amount: string }>(
        `SELECT id, invitation_id, plan, amount
           FROM t_payment
          WHERE guid = $1 AND payment_provider = 'mock' AND payment_provider_ref IS NULL`,
        [String(b.paymentId)],
      )
    : null;
  if (!pay) return err('Unknown payment.', 404);
  await q(
    `UPDATE t_payment
        SET payment_status = 'approved', received_amount = amount, updated_on = CURRENT_TIMESTAMP
      WHERE id = $1`,
    [pay.id],
  );
  await applyPlan(pay.invitation_id, pay.plan);
  return json({ ok: true });
}
