'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import TemplateRenderer from './TemplateRenderer';
import { loadInviteDraft, mergeDraftIntoConfig } from '@/lib/draft-cache';
import type { GuestView, InviteConfig } from '@/lib/types';

type Props = {
  templateId: string;
  templateName: string;
  templatePriceInr: number;
  rawHtml: string;
  initialConfig: InviteConfig;
  initialGuest: GuestView;
};

export default function DemoViewer({
  templateId,
  templateName,
  templatePriceInr,
  rawHtml,
  initialConfig,
  initialGuest,
}: Props) {
  const [liveConfig, setLiveConfig] = useState<InviteConfig>(initialConfig);

  // Auto-fill this demo with the user's cached details if they already entered them in this session
  useEffect(() => {
    const cached = loadInviteDraft(initialConfig.occasion);
    if (cached) {
      setLiveConfig(mergeDraftIntoConfig(initialConfig, cached));
    } else {
      setLiveConfig(initialConfig);
    }
  }, [initialConfig]);

  const endCta = (
    <div
      style={{
        background: '#ffffff',
        color: '#23131b',
        borderRadius: 18,
        padding: '22px 20px',
        border: '1px solid rgba(184,137,58,0.45)',
        boxShadow: '0 12px 28px rgba(0,0,0,0.08)',
        textAlign: 'center',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#9c7129', marginBottom: 6 }}>
        {templateName} · ₹{templatePriceInr}
      </div>
      <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>
        Love this invitation design?
      </div>
      <p style={{ margin: '0 auto 16px', fontSize: 13.5, color: '#6e5861', maxWidth: '40ch', lineHeight: 1.5 }}>
        Personalize it with your names, event schedule, venue map, photos, and music in minutes.
      </p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
        <a
          href="/templates"
          target="_top"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '10px 18px',
            borderRadius: 999,
            border: '1px solid #d9c4b0',
            background: '#fcf8f3',
            color: '#23131b',
            textDecoration: 'none',
            fontSize: 13.5,
            fontWeight: 600,
          }}
        >
          ← All Templates
        </a>
        <a
          href={`/create?template=${encodeURIComponent(templateId)}`}
          target="_top"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '10px 20px',
            borderRadius: 999,
            border: '1px solid #6e1834',
            background: '#6e1834',
            color: '#ffffff',
            textDecoration: 'none',
            fontSize: 13.5,
            fontWeight: 600,
          }}
        >
          Use This Template →
        </a>
      </div>
    </div>
  );

  return (
    <div className="demo-shell">
      <header className="demo-topbar">
        <Link href="/templates" className="demo-back-btn">
          ← All Templates
        </Link>
        <div className="demo-meta">
          <span className="demo-title">{templateName}</span>
          <span className="demo-price">₹{templatePriceInr}</span>
        </div>
        <Link href={`/create?template=${templateId}`} className="btn small primary">
          Use This Template →
        </Link>
      </header>

      <div className="demo-stage">
        <TemplateRenderer
          rawHtml={rawHtml}
          config={liveConfig}
          plan="platinum"
          slug={`demo-${templateId}`}
          guest={initialGuest}
          mode="demo"
          footer={endCta}
        />
      </div>
    </div>
  );
}
