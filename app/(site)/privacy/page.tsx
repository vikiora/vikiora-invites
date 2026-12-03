import type { Metadata } from 'next';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = { title: 'Privacy Policy' };

export default function Privacy() {
  return (
    <article className="prose">
      <h1>Privacy Policy</h1>
      <p className="muted small">Last updated: December 2026</p>

      <h2>What we collect</h2>
      <p>
        When a host creates an account or an invitation on {BRAND}, we store the details they provide—such as account
        contact info (email or mobile number), event details, venue information, and uploaded photos or videos. If a host
        adds a guest list, we store each guest&apos;s name, optional relationship group, and phone number. When a guest opens
        an invitation or submits an RSVP, we record the open event, reply status, guest count, and optional note.
      </p>

      <h2>Why we collect it</h2>
      <p>
        We use this information solely to render your digital invitation, let the host track opens and RSVPs, generate
        downloadable keepsakes, and help the host share invitations via WhatsApp. We never sell personal data to third parties.
      </p>

      <h2>Guest consent</h2>
      <p>
        Hosts confirm that they have permission from their guests before adding guest contact details. Any guest or host
        can request immediate removal of their data at any time by contacting us.
      </p>

      <h2>Privacy-first automatic expiry &amp; retention</h2>
      <p>
        {BRAND} is designed to minimize data retention after your celebration ends. Uploaded photos and media are
        automatically purged from cloud storage 15 days after the event date, and guest lists, RSVPs, and personal
        details are wiped automatically once an invitation expires. Hosts can also delete their invitation and all
        associated files immediately at any time from the management dashboard.
      </p>

      <h2>Advertising &amp; cookies</h2>
      <p>
        We use essential HttpOnly session cookies to keep signed-in hosts authenticated. Free pages and invitations may
        display advertisements served by Google AdSense, which may use cookies in accordance with Google&apos;s privacy policy.
        Paid passes do not display ads on guest invitations.
      </p>

      <h2>Contact &amp; data requests</h2>
      <p>
        For privacy questions, data deletion requests, or support, email us at{' '}
        <a href="mailto:vikiora.ai@gmail.com">vikiora.ai@gmail.com</a> or message us on Instagram at{' '}
        <a href="https://www.instagram.com/vikiora.ai/" target="_blank" rel="noopener noreferrer">
          @vikiora.ai
        </a>.
      </p>
    </article>
  );
}
