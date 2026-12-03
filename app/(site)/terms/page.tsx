import type { Metadata } from 'next';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = { title: 'Terms of Use' };

export default function Terms() {
  return (
    <article className="prose">
      <h1>Terms of Use</h1>
      <p className="muted small">Last updated: December 2026</p>

      <h2>Your content</h2>
      <p>
        By creating an invitation on {BRAND}, you confirm that you own or have permission to use every photo, video,
        music track, and piece of text you upload, and that you have permission from every guest whose details you add.
      </p>

      <h2>Acceptable use &amp; moderation</h2>
      <p>
        We may suspend or remove any invitation that is abusive, unlawful, deceptive, or infringes another person&apos;s
        rights. If you see an invitation that violates these terms, please report it to{' '}
        <a href="mailto:vikiora.ai@gmail.com">vikiora.ai@gmail.com</a>.
      </p>

      <h2>Payments &amp; refunds</h2>
      <p>
        Event Passes are a one-time payment per invitation (not a recurring subscription) and allow editing up to your
        event date. Because digital invitation passes unlock immediately upon activation, completed purchases are
        generally non-refundable once an invitation has been shared or published. If you experience a duplicate charge,
        failed payment debit, or technical issue preventing delivery, email{' '}
        <a href="mailto:vikiora.ai@gmail.com">vikiora.ai@gmail.com</a> within 7 days with your payment reference and we
        will review and process eligible refunds within 5–7 business days.
      </p>

      <h2>WhatsApp sharing</h2>
      <p>
        Send invitations only to family, friends, and guests who expect to hear from you. You are responsible for
        messages sent from your own WhatsApp account.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about these terms? Reach out at{' '}
        <a href="mailto:vikiora.ai@gmail.com">vikiora.ai@gmail.com</a> or on Instagram at{' '}
        <a href="https://www.instagram.com/vikiora.ai/" target="_blank" rel="noopener noreferrer">
          @vikiora.ai
        </a>.
      </p>
    </article>
  );
}
