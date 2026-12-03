'use client';
import { useState } from 'react';
import Link from 'next/link';
import type { OccasionMeta, TemplateMeta } from '@/lib/occasions';
import type { VideoTemplateMeta } from '@/lib/video-templates';
import TemplateCard from './TemplateCard';

type Props = {
  occasion: OccasionMeta;
  htmlTemplates: TemplateMeta[];
  videoTemplates: VideoTemplateMeta[];
};

export default function OccasionHub({ occasion, htmlTemplates, videoTemplates }: Props) {
  const [mode, setMode] = useState<'html' | 'video'>('html');

  return (
    <section>
      {/* Two Clear Format Options: Simple Template vs Video Template */}
      <div className="occ-format-grid" role="tablist" aria-label="Choose invitation format">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'html'}
          className={`occ-format-card ${mode === 'html' ? 'on' : ''}`}
          onClick={() => setMode('html')}
        >
          <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
            <span className="pill ok">Interactive Web Invite</span>
            <span className="muted small">{htmlTemplates.length} {htmlTemplates.length === 1 ? 'template' : 'templates'}</span>
          </div>
          <h3>Simple HTML Templates</h3>
          <p className="muted small" style={{ margin: 0 }}>
            Full animated invitation with couple/host details, multi-event schedule, countdown, Google Maps, photos, personal WhatsApp links &amp; live RSVP.
          </p>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'video'}
          className={`occ-format-card ${mode === 'video' ? 'on' : ''}`}
          onClick={() => setMode('video')}
        >
          <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
            <span className="pill warn">Downloadable MP4</span>
            <span className="muted small">{videoTemplates.length} {videoTemplates.length === 1 ? 'video' : 'videos'}</span>
          </div>
          <h3>Video Templates</h3>
          <p className="muted small" style={{ margin: 0 }}>
            Cinematic animated invite video with your names revealed live on screen — download watermark-free for WhatsApp or attach a full HTML RSVP site.
          </p>
        </button>
      </div>

      {/* Simple HTML Templates Grid */}
      {mode === 'html' ? (
        <div style={{ marginTop: 22 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ margin: 0, fontSize: 24 }}>
              {occasion.label} Simple HTML Templates ({htmlTemplates.length})
            </h2>
            <Link href="/templates" className="btn small">All HTML Templates</Link>
          </div>
          {htmlTemplates.length > 0 ? (
            <div className="tgrid">
              {htmlTemplates.map((t) => (
                <TemplateCard key={t.id} tpl={t} />
              ))}
            </div>
          ) : (
            <div className="panel">
              <p className="muted" style={{ margin: 0 }}>
                More {occasion.label.toLowerCase()} HTML designs are being added soon. Meanwhile you can customize any template in our <Link href="/templates">full gallery</Link>.
              </p>
            </div>
          )}
        </div>
      ) : (
        /* Video Templates Grid */
        <div style={{ marginTop: 22 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ margin: 0, fontSize: 24 }}>
              {occasion.label} Video Templates ({videoTemplates.length})
            </h2>
            <Link href="/videos" className="btn small">All Video Templates</Link>
          </div>
          {videoTemplates.length > 0 ? (
            <div className="vid-grid">
              {videoTemplates.map((v) => (
                <article key={v.id} className="vid-card">
                  <div className="vid-thumb">
                    <video src={v.videoUrl} muted loop autoPlay playsInline preload="metadata" />
                    <span className="vid-badge">{v.badge}</span>
                    <span className="vid-price-tag">₹{v.priceInr}</span>
                  </div>
                  <div className="vid-body">
                    <h3 style={{ margin: '0 0 6px', fontSize: 21 }}>{v.name}</h3>
                    <p className="muted small" style={{ margin: '0 0 14px' }}>{v.description}</p>
                    <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                      <span className="small muted">
                        Video <b>₹{v.priceInr}</b> · + HTML Combo <b>+₹{v.comboAddonInr}</b>
                      </span>
                      <Link href={`/videos/${v.id}`} className="btn primary small">
                        Customize Video →
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="panel" style={{ textAlign: 'center', padding: 28 }}>
              <h3 style={{ marginTop: 0 }}>{occasion.label} Video Templates Coming Soon</h3>
              <p className="muted" style={{ maxWidth: '50ch', margin: '0 auto 14px' }}>
                We are crafting dedicated 3D animated videos for {occasion.label.toLowerCase()}. You can try our Simple HTML templates right now or preview our Wedding video studio!
              </p>
              <div className="row" style={{ justifyContent: 'center', gap: 10 }}>
                <button type="button" className="btn primary small" onClick={() => setMode('html')}>
                  View Simple HTML Templates
                </button>
                <Link href="/videos" className="btn small">Browse All Video Invites</Link>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
