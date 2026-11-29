import type { Metadata } from 'next';
import Link from 'next/link';
import { GUIDES } from '@/lib/guides';
import AdSlot from '@/components/AdSlot';

export const metadata: Metadata = { title: 'Invitation guides', description: 'Wording, etiquette and WhatsApp tips for invitations.' };

export default function Guides() {
  return (
    <>
      <h1>Guides</h1>
      <p className="lead">Short guides for writing and sending invitations.</p>
      <div className="grid">
        {GUIDES.map((g) => (
          <Link key={g.slug} href={`/guides/${g.slug}`} className="tcard" style={{ textDecoration: 'none', color: 'inherit' }}>
            <div className="body"><h3>{g.title}</h3><p>{g.summary}</p></div>
          </Link>
        ))}
      </div>
      <AdSlot placement="guides" />
    </>
  );
}
