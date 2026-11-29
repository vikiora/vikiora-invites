import { one, q } from '@/lib/db';
import { applyPlan } from '@/lib/service';
import { verifyWebhookSignature } from '@/lib/payments';
import { PAYMENTS_DISABLED_MSG, isPricingEnabled } from '@/lib/plans';
import { err } from '@/lib/util';
import type { PlanId } from '@/lib/types';

/** Razorpay calls this when a payment is captured. This is the safety net if the browser closes early. */
export async function POST(req: Request) {
  if (!isPricingEnabled()) return err(PAYMENTS_DISABLED_MSG, 503);
  const raw = await req.text();
  const sig = req.headers.get('x-razorpay-signature') || '';
  if (!verifyWebhookSignature(raw, sig)) return new Response('bad signature', { status: 400 });
  let event: any;
  try { event = JSON.parse(raw); } catch { return new Response('bad json', { status: 400 }); }
  if (event.event === 'payment.captured' || event.event === 'order.paid') {
    const payment = event.payload?.payment?.entity;
    const orderId = payment?.order_id || event.payload?.order?.entity?.id;
    if (orderId) {
      const pay = await one<{ id: string; invitation_id: string; plan: PlanId; status: string }>(
        'SELECT id, invitation_id, plan, status FROM payments WHERE gateway_order_id=$1',
        [orderId],
      );
      if (pay && pay.status !== 'paid') {
        await q(`UPDATE payments SET status='paid', gateway_payment_id=$2 WHERE id=$1`, [pay.id, payment?.id ?? null]);
        await applyPlan(pay.invitation_id, pay.plan);
      }
    }
  }
  return new Response('ok');
}
