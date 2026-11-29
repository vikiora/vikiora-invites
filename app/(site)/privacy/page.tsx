import type { Metadata } from 'next';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = { title: 'Privacy' };

export default function Privacy() {
  return (
    <article className="prose">
      <h1>Privacy</h1>
      <div className="notice">This is a starting draft. Have a lawyer review it against India&apos;s Digital Personal Data Protection Act before you launch.</div>
      <h2>What we collect</h2>
      <p>When a host creates an invitation we store the details they enter, such as names, event details and photos. If a host adds a guest list we store each guest&apos;s name and, if given, phone number. When a guest opens an invitation we record that it was opened and on what kind of device. When a guest replies we store their name, reply, number of people and note.</p>
      <h2>Why we collect it</h2>
      <p>Only to show the invitation, let the host see who has opened it and replied, and send invitations through WhatsApp. We do not sell personal data.</p>
      <h2>Consent</h2>
      <p>Hosts confirm that they have each guest&apos;s permission to be contacted before adding them. A guest can ask the host, or us, to remove their details at any time.</p>
      <h2>How long we keep it</h2>
      <p>We delete an invitation, its guest list, replies and files about 90 days after the event date. A host can delete everything earlier from the invitation&apos;s management page.</p>
      <h2>Advertising</h2>
      <p>Free invitations and some pages show ads from Google. Google may use cookies to show ads. Paid invitations show no ads.</p>
      <h2>Contact</h2>
      <p>Write to the {BRAND} support address shown on the website for any request about your data.</p>
    </article>
  );
}
