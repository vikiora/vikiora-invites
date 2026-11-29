import { createHmac, timingSafeEqual } from 'crypto';
import { isPricingEnabled } from './plans';

export type PaymentMode = 'mock' | 'razorpay' | 'off';

/**
 * razorpay: real payments. mock: a test button that unlocks plans without money.
 * Always 'off' when PRICING_ENABLED is not true.
 * In production without Razorpay keys, payments are off unless PAYMENT_MODE=mock is set on purpose.
 */
export function paymentMode(): PaymentMode {
  if (!isPricingEnabled()) return 'off';
  if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.PAYMENT_MODE !== 'mock') return 'razorpay';
  if (process.env.PAYMENT_MODE === 'mock') return 'mock';
  return process.env.NODE_ENV === 'production' ? 'off' : 'mock';
}

export async function createRazorpayOrder(amountPaise: number, receipt: string): Promise<{ id: string }> {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Basic ${auth}` },
    body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt: receipt.slice(0, 40) }),
  });
  if (!res.ok) throw new Error(`Razorpay order failed: ${res.status}`);
  return (await res.json()) as { id: string };
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Checks the signature the browser receives after a successful payment. */
export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean {
  const expected = createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '').update(`${orderId}|${paymentId}`).digest('hex');
  return safeEqual(expected, signature);
}

/** Checks the signature on a webhook call from Razorpay. */
export function verifyWebhookSignature(rawBody: string, signature: string): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqual(expected, signature);
}
