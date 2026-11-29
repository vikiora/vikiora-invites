import Link from 'next/link';
import { BRAND } from '@/lib/brand';

export default function CelebrationConcluded({ eventTitle }: { eventTitle: string }) {
  return (
    <main className="concluded-wrap">
      <div className="concluded-card">
        <div className="concluded-shield" aria-hidden="true">
          <svg viewBox="0 0 64 64" width="44" height="44" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M32 6 12 14v16c0 14 8.5 24.5 20 28 11.5-3.5 20-14 20-28V14L32 6Z" />
            <path d="m23 32 6 6 12-13" />
          </svg>
        </div>

        <div className="eyebrow" style={{ marginBottom: 8 }}>{BRAND} · Privacy-First Policy</div>
        <h1 className="concluded-title">{eventTitle}</h1>

        <p className="concluded-lead">
          <strong>This celebration has concluded.</strong>
        </p>
        <p className="concluded-copy">
          In accordance with Vikiora&apos;s Privacy-First Policy, all personal photos, videos, venue details, and guest records have been permanently removed.
        </p>

        <div className="concluded-actions">
          <Link href="/" className="btn primary lg">
            Create Your Own Invitation with Vikiora
          </Link>
        </div>
      </div>
    </main>
  );
}
