import { one, q } from '@/lib/db';
import { applyPlan } from '@/lib/service';
import { verifyWebhookSignature } from '@/lib/payments';
import { PAYMENTS_DISABLED_MSG, isPricingEnabled } from '@/lib/plans';
import { err } from '@/lib/util';
import type { PlanId } from '@/lib/types';

/** Razorpay calls this when a payment is captured or fails. */
export async function POST(req: Request) {
  if (!isPricingEnabled()) return err(PAYMENTS_DISABLED_MSG, 503);
  const raw = await req.text();
  const sig = req.headers.get('x-razorpay-signature') || '';
  if (!verifyWebhookSignature(raw, sig)) return new Response('bad signature', { status: 400 });
  let event: any;
  try { event = JSON.parse(raw); } catch { return new Response('bad json', { status: 400 }); }

  const payment = event.payload?.payment?.entity;
  const orderId = payment?.order_id || event.payload?.order?.entity?.id;

  if ((event.event === 'payment.captured' || event.event === 'order.paid') && orderId) {
    const pay = await one<{ id: string; invitation_id: string; plan: PlanId; payment_status: string; metadata_json: any }>(
      'SELECT id, invitation_id, plan, payment_status, metadata_json FROM t_payment WHERE payment_provider_ref = $1',
      [orderId],
    );
    if (pay && pay.payment_status !== 'approved') {
      const received = payment?.amount ? (Number(payment.amount) / 100).toFixed(2) : null;
      await q(
        `UPDATE t_payment
            SET payment_status = 'approved',
                received_amount = COALESCE($2::numeric, amount),
                updated_on = CURRENT_TIMESTAMP
          WHERE id = $1`,
        [pay.id, received],
      );
      const meta = typeof pay.metadata_json === 'string' ? JSON.parse(pay.metadata_json) : pay.metadata_json;
      await applyPlan(pay.invitation_id, pay.plan, meta?.addons ?? null);
    }
  } else if (event.event === 'payment.failed' && orderId) {
    const code = String(payment?.error_code || 'PAYMENT_FAILED').slice(0, 32);
    await q(
      `UPDATE t_payment
          SET payment_status = 'failed', error_code = $2, attempts = attempts + 1, updated_on = CURRENT_TIMESTAMP
        WHERE payment_provider_ref = $1 AND payment_status = 'pending'`,
      [orderId, code],
    );
  }
  return new Response('ok');
}
