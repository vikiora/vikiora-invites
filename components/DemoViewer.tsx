'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import TemplateRenderer from './TemplateRenderer';
import { loadInviteDraft, mergeDraftIntoConfig } from '@/lib/draft-cache';
import type { GuestView, InviteConfig } from '@/lib/types';

type Props = {
  templateId: string;
  rawHtml: string;
  initialConfig: InviteConfig;
  initialGuest: GuestView;
  isHi: boolean;
};

export default function DemoViewer({
  templateId,
  rawHtml,
  initialConfig,
  initialGuest,
  isHi,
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

  return (
    <>
      <TemplateRenderer
        rawHtml={rawHtml}
        config={liveConfig}
        plan="platinum"
        slug={`demo-${templateId}`}
        guest={initialGuest}
        mode="demo"
      />

      <div
        className="demo-bar"
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          padding: '10px 14px',
        }}
      >
        <Link className="btn small" href={isHi ? `/demo/${templateId}` : `/demo/${templateId}?lang=hi`}>
          {isHi ? 'English' : 'हिन्दी'}
        </Link>
        <Link className="btn small primary" href={`/create?template=${templateId}`}>
          Use this template
        </Link>
        <Link href="/templates" style={{ fontSize: 13.5 }}>
          All templates
        </Link>
      </div>
    </>
  );
}
