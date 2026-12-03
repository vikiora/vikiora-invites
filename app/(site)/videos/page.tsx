import type { Metadata } from 'next';
import Link from 'next/link';
import { getVideoTemplates } from '@/lib/video-templates';
import { BRAND } from '@/lib/brand';
import AdSlot from '@/components/AdSlot';

export const metadata: Metadata = {
  title: `Video Invitations — Downloadable WhatsApp Invite Videos | ${BRAND}`,
  description:
    'Edit first, pay later. Customize animated 3D video invitations with your own names, date, and venue — preview live and download watermark-free for WhatsApp.',
};

export default function VideosGalleryPage() {
  const videos = getVideoTemplates();

  return (
    <>
      <div className="page-hero">
        <div className="eyebrow">Video Invitations · Edit First, Pay Later</div>
        <h1>Animated Video Invitations for WhatsApp</h1>
        <p className="lead">
          Choose a cinematic video design, type your names, date, and venue, preview live on the scroll, and download your watermark-free video — or pair it with a full Interactive HTML Invitation &amp; RSVP site.
        </p>
        <div className="row" style={{ gap: 10, marginTop: 14 }}>
          <span className="pill ok">✓ Free Instant Live Preview</span>
          <span className="pill">✓ Downloadable WhatsApp Video</span>
          <span className="pill warn">✦ Optional HTML + RSVP Combo</span>
        </div>
      </div>

      <section className="section" style={{ marginTop: 16 }}>
        <div className="vid-grid">
          {videos.map((v) => (
            <article key={v.id} className="vid-card">
              <div className="vid-thumb">
                <video
                  src={v.videoUrl}
                  muted
                  loop
                  autoPlay
                  playsInline
                  preload="metadata"
                />
                <span className="vid-badge">{v.badge}</span>
                <span className="vid-price-tag">₹{v.priceInr}</span>
              </div>
              <div className="vid-body">
                <div className="eyebrow" style={{ marginBottom: 4 }}>{v.occasion}</div>
                <h2 style={{ margin: '0 0 6px', fontSize: 22 }}>{v.name}</h2>
                <p className="muted small" style={{ margin: '0 0 14px' }}>{v.description}</p>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <span className="small muted">
                    Video only <b>₹{v.priceInr}</b> · + HTML Combo <b>+₹{v.comboAddonInr}</b>
                  </span>
                  <Link href={`/videos/${v.id}`} className="btn primary small">
                    Customize Video →
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="panel" style={{ marginTop: 32, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <h3 style={{ marginBottom: 4 }}>Looking for interactive web invitations with RSVP &amp; Google Maps?</h3>
          <p className="muted" style={{ margin: 0 }}>
            Explore our 10 standalone HTML Invitation Templates with personalized guest links and live RSVP tracking.
          </p>
        </div>
        <Link className="btn" href="/templates">Browse HTML Invites →</Link>
      </div>

      <AdSlot placement="gallery" />
    </>
  );
}
