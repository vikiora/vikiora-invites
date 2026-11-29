import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getGuestByCode, getInvitationBySlug } from '@/lib/db';
import { PLANS, effectivePlanId } from '@/lib/plans';
import { TRACKS } from '@/lib/music';
import { BRAND } from '@/lib/brand';
import { siteUrl } from '@/lib/util';
import InvitationView from '@/components/InvitationView';
import AdSlot from '@/components/AdSlot';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ g?: string }> };

function nice(iso: string) {
  return new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
}

/**
 * The preview card in WhatsApp is built from this. It is the same for every guest on purpose:
 * Meta advises that og:url must not carry guest-specific values. The image comes from ./opengraph-image.tsx.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const inv = await getInvitationBySlug(slug);
  if (!inv) return { title: 'Invitation not found', robots: { index: false } };
  const c = inv.config;
  const names = c.names.join(' & ');
  const kindMap = {
    wedding: 'wedding',
    engagement: 'engagement',
    birthday: 'birthday',
    anniversary: 'anniversary',
    housewarming: 'housewarming',
    celebration: 'celebration',
  };
  const kind = kindMap[c.occasion] ?? 'celebration';
  const title = c.occasion === 'birthday' ? `${names}'s birthday invitation` : `${names} · ${kind} invitation`;
  const description = `${nice(c.dateTime)} · ${c.venue.name}`;
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, url: `${siteUrl()}/i/${slug}`, siteName: BRAND, type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function InvitationPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { g } = await searchParams;
  const inv = await getInvitationBySlug(slug);
  if (!inv) notFound();
  const planId = effectivePlanId(inv.plan);
  const plan = PLANS[planId];
  const guestRow = g && plan.personalLinks ? await getGuestByCode(inv.id, g) : null;
  return (
    <InvitationView
      config={inv.config}
      plan={planId}
      slug={inv.slug}
      guest={guestRow ? { name: guestRow.name, relationship: guestRow.relationship, code: guestRow.code } : null}
      mode="live"
      tracks={TRACKS}
      footer={plan.ads ? <AdSlot placement="invite" /> : null}
    />
  );
}
