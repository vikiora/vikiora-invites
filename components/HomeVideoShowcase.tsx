'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { VideoTemplateMeta } from '@/lib/video-templates';

const ROTATE_MS = 8000;

export default function HomeVideoShowcase({ videos }: { videos: VideoTemplateMeta[] }) {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = videos.length;
  useEffect(() => {
    if (count <= 1 || paused) return;
    const t = setInterval(() => setIdx((i) => (i + 1) % count), ROTATE_MS);
    return () => clearInterval(t);
  }, [count, paused]);

  if (!count) return null;
  const active = videos[idx % count];

  return (
    <section
      className="vid-spotlight"
      aria-label="Featured Video Invitations"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="vid-spot-copy">
        <div className="row" style={{ gap: 8, alignItems: 'center', marginBottom: 4 }}>
          <span className="eyebrow" style={{ margin: 0 }}>Featured Video Invite · {active.occasion}</span>
          {count > 1 && (
            <span className="pill" style={{ fontSize: 11 }}>
              {idx + 1} / {count}
            </span>
          )}
        </div>
        <h2 style={{ margin: '2px 0 6px' }}>{active.name}</h2>
        <p className="muted" style={{ margin: '0 0 14px', maxWidth: '50ch' }}>
          {active.description}
        </p>
        <div className="row" style={{ gap: 10, alignItems: 'center' }}>
          <Link href={`/videos/${active.id}`} className="btn primary small">
            Customize This Video — ₹{active.priceInr} →
          </Link>
          <Link href="/videos" className="btn small">
            All Video Invites ({count})
          </Link>
        </div>

        {count > 1 && (
          <div className="row" style={{ gap: 6, marginTop: 14, alignItems: 'center' }} role="tablist" aria-label="Switch featured video">
            {videos.map((v, i) => (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={i === idx}
                aria-label={`Show ${v.name}`}
                onClick={() => setIdx(i)}
                style={{
                  width: i === idx ? 22 : 8,
                  height: 8,
                  borderRadius: 999,
                  border: 0,
                  padding: 0,
                  cursor: 'pointer',
                  background: i === idx ? 'var(--maroon)' : '#d9c4b0',
                  transition: 'width .2s ease, background .2s ease',
                }}
              />
            ))}
          </div>
        )}
      </div>

      <Link
        href={`/videos/${active.id}`}
        className="vid-spot-media"
        aria-label={`Customize ${active.name} video invitation`}
      >
        <video
          key={active.id}
          src={active.videoUrl}
          muted
          loop
          autoPlay
          playsInline
          preload="metadata"
        />
        <span className="vid-badge">▶ {active.badge}</span>
        <span className="vid-price-tag">₹{active.priceInr}</span>
      </Link>
    </section>
  );
}
