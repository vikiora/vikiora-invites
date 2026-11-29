'use client';
import { useEffect } from 'react';

export type Placement = 'gallery' | 'postsave' | 'invite' | 'guides';

/**
 * Google AdSense slot. Where ads appear is set in the Master Brief:
 * gallery and guide pages, the page after saving a free invitation, and below free-plan invitations.
 * Without AdSense settings it shows nothing in production and a grey box while developing.
 */
export default function AdSlot({ placement }: { placement: Placement }) {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
  // Each variable is written out in full so Next.js can put its value into the page.
  const slots: Record<Placement, string | undefined> = {
    gallery: process.env.NEXT_PUBLIC_ADSENSE_SLOT_GALLERY,
    postsave: process.env.NEXT_PUBLIC_ADSENSE_SLOT_POSTSAVE,
    invite: process.env.NEXT_PUBLIC_ADSENSE_SLOT_INVITE,
    guides: process.env.NEXT_PUBLIC_ADSENSE_SLOT_GUIDES,
  };
  const slot = slots[placement];
  const ready = !!client && !!slot;

  useEffect(() => {
    if (!ready) return;
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      (w.adsbygoogle = w.adsbygoogle || []).push({});
    } catch { /* ad blocked */ }
  }, [ready]);

  if (!ready) {
    return process.env.NODE_ENV !== 'production' ? <div className="ad-placeholder">Ad slot: {placement}</div> : null;
  }
  return <ins className="adsbygoogle" style={{ display: 'block' }} data-ad-client={client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />;
}
