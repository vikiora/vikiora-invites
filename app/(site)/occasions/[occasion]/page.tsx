import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { OCCASIONS, isOccasion } from '@/lib/occasions';
import { getTemplates } from '@/lib/templates';
import { getVideoTemplates } from '@/lib/video-templates';
import { BRAND } from '@/lib/brand';
import OccasionHub from '@/components/OccasionHub';
import AdSlot from '@/components/AdSlot';

export function generateStaticParams() {
  return OCCASIONS.map((o) => ({ occasion: o.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ occasion: string }> }): Promise<Metadata> {
  const { occasion } = await params;
  const meta = OCCASIONS.find((o) => o.id === occasion);
  if (!meta) return {};
  return {
    title: `${meta.label} Invitations — Simple HTML & Video Templates | ${BRAND}`,
    description: `${meta.tagline} Choose between interactive HTML templates and downloadable MP4 video invitations.`,
  };
}

export default async function OccasionPage({ params }: { params: Promise<{ occasion: string }> }) {
  const { occasion } = await params;
  if (!isOccasion(occasion)) notFound();
  const meta = OCCASIONS.find((o) => o.id === occasion)!;

  const htmlTemplates = getTemplates().filter((t) => t.occasion === occasion);
  const videoTemplates = getVideoTemplates().filter((v) => v.occasion === occasion);

  return (
    <>
      <div className="page-hero">
        <div className="row" style={{ gap: 8, marginBottom: 8 }}>
          <Link href="/" className="small muted" style={{ textDecoration: 'none' }}>Home</Link>
          <span className="small muted">/</span>
          <span className="small" style={{ color: 'var(--maroon)', fontWeight: 600 }}>{meta.label}</span>
        </div>
        <div className="eyebrow">{meta.icon} {meta.label} · {meta.hindiLabel}</div>
        <h1>{meta.label} Invitations</h1>
        <p className="lead">{meta.tagline} Choose whether you want a <b>Simple HTML Template</b> or a <b>Video Template</b> below.</p>
      </div>

      {/* Quick switcher to jump to other occasions */}
      <div className="filter-bar" style={{ marginBottom: 20 }}>
        {OCCASIONS.map((o) => (
          <Link
            key={o.id}
            href={`/occasions/${o.id}`}
            className={`filter-pill ${o.id === occasion ? 'on' : ''}`}
            style={{ textDecoration: 'none' }}
          >
            {o.icon} {o.label}
          </Link>
        ))}
      </div>

      <OccasionHub
        occasion={meta}
        htmlTemplates={htmlTemplates}
        videoTemplates={videoTemplates}
      />

      <AdSlot placement="gallery" />
    </>
  );
}
