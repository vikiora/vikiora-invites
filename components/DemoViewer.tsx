'use client';
import { useState } from 'react';
import Link from 'next/link';
import TemplateRenderer from './TemplateRenderer';
import type { GuestView, InviteConfig } from '@/lib/types';
import { isCoupleOccasion } from '@/lib/occasions';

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
  const couple = isCoupleOccasion(initialConfig.occasion);
  const [name1, setName1] = useState(initialConfig.names[0] ?? '');
  const [name2, setName2] = useState(initialConfig.names[1] ?? '');
  const [guestName, setGuestName] = useState(initialGuest?.name ?? '');
  const [venueName, setVenueName] = useState(initialConfig.venue.name ?? '');
  const [openEdit, setOpenEdit] = useState(true);

  const liveConfig: InviteConfig = {
    ...initialConfig,
    names: couple ? [name1 || initialConfig.names[0] || '', name2 || initialConfig.names[1] || ''] : [name1 || initialConfig.names[0] || ''],
    venue: {
      ...initialConfig.venue,
      name: venueName || initialConfig.venue.name,
    },
  };

  const liveGuest: GuestView = guestName.trim()
    ? { name: guestName.trim(), relationship: initialGuest?.relationship ?? null, code: 'demo' }
    : null;

  return (
    <>
      <TemplateRenderer
        rawHtml={rawHtml}
        config={liveConfig}
        plan="platinum"
        slug={`demo-${templateId}`}
        guest={liveGuest}
        mode="demo"
      />

      <div className="demo-bar" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10, padding: '12px 16px' }}>
        {openEdit && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'center' }}>
            <input
              type="text"
              value={name1}
              onChange={(e) => setName1(e.target.value)}
              placeholder={couple ? 'First name (Groom)' : 'Name'}
              aria-label="First name"
              style={{ maxWidth: 150, padding: '6px 10px', fontSize: 13 }}
            />
            {couple && (
              <input
                type="text"
                value={name2}
                onChange={(e) => setName2(e.target.value)}
                placeholder="Second name (Bride)"
                aria-label="Second name"
                style={{ maxWidth: 150, padding: '6px 10px', fontSize: 13 }}
              />
            )}
            <input
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Guest name (e.g. Ramesh)"
              aria-label="Guest name"
              style={{ maxWidth: 170, padding: '6px 10px', fontSize: 13 }}
            />
            <input
              type="text"
              value={venueName}
              onChange={(e) => setVenueName(e.target.value)}
              placeholder="Venue name"
              aria-label="Venue name"
              style={{ maxWidth: 170, padding: '6px 10px', fontSize: 13 }}
            />
          </div>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'center' }}>
          <span>Demo ({isHi ? 'हिन्दी' : 'English'})</span>
          <button type="button" className="btn small" onClick={() => setOpenEdit((v) => !v)}>
            {openEdit ? 'Hide Name Editor' : 'Try Your Names'}
          </button>
          <Link className="btn small" href={isHi ? `/demo/${templateId}` : `/demo/${templateId}?lang=hi`}>
            {isHi ? 'English' : 'हिन्दी'}
          </Link>
          <Link className="btn small primary" href={`/create?template=${templateId}`}>
            Use this template
          </Link>
          <Link href="/templates">All templates</Link>
        </div>
      </div>
    </>
  );
}
