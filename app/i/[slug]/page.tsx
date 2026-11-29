import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getGuestByCode, getInvitationBySlug, one } from '@/lib/db';
import { PLANS, effectivePlanId } from '@/lib/plans';
import { getTemplate, getAllTemplateRecords } from '@/lib/templates';
import { buildEventTitle, computeExpiresAt, isInvitationExpired, resolveLastEventDate } from '@/lib/expiry';
import { TRACKS } from '@/lib/music';
import { BRAND } from '@/lib/brand';
import { siteUrl } from '@/lib/util';
import TemplateRenderer from '@/components/TemplateRenderer';
import CelebrationConcluded from '@/components/CelebrationConcluded';
import AdSlot from '@/components/AdSlot';
import type { GuestRow } from '@/lib/types';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ g?: string; guest?: string; gid?: string }> };

function nice(iso: string) {
  return new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const inv = await getInvitationBySlug(slug);
  if (!inv) return { title: 'Invitation not found', robots: { index: false } };
  if (isInvitationExpired(inv)) {
    const preserved = inv.event_title || buildEventTitle(inv.config);
    return {
      title: `${preserved} — Celebration Concluded`,
      description: 'This celebration has concluded. All personal media and guest records have been permanently removed.',
      robots: { index: false, follow: false },
    };
  }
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
  const { g, guest: guestParam, gid } = await searchParams;
  const inv = await getInvitationBySlug(slug);
  if (!inv) notFound();

  // Route Guard: never render 404 or load the HTML template once expired.
  if (isInvitationExpired(inv)) {
    return <CelebrationConcluded eventTitle={inv.event_title || buildEventTitle(inv.config)} />;
  }

  const tpl = getTemplate(inv.config.template) ?? getAllTemplateRecords()[0];
  if (!tpl) notFound();
  const planId = effectivePlanId(inv.plan);
  const plan = PLANS[planId];

  let guestRow: GuestRow | null = null;
  if (g && plan.personalLinks) {
    guestRow = await getGuestByCode(inv.id, g);
  } else if (gid && plan.personalLinks) {
    guestRow = await one<GuestRow>('SELECT * FROM guests WHERE invitation_id=$1 AND id=$2', [inv.id, gid]);
  }

  const cleanGuestParam = typeof guestParam === 'string'
    ? guestParam.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100)
    : '';

  const resolvedGuest = guestRow
    ? { name: cleanGuestParam || guestRow.name, relationship: guestRow.relationship, code: guestRow.code }
    : cleanGuestParam
      ? { name: cleanGuestParam, relationship: null, code: '' }
      : null;

  const expiresAtIso = inv.expires_at
    ? new Date(inv.expires_at).toISOString()
    : computeExpiresAt({
        planId,
        createdAt: inv.created_at,
        lastEventDate: resolveLastEventDate(inv.config),
      }).toISOString();

  return (
    <TemplateRenderer
      rawHtml={tpl.html}
      config={inv.config}
      plan={planId}
      slug={inv.slug}
      guest={resolvedGuest}
      mode="live"
      tracks={TRACKS}
      expiresAt={expiresAtIso}
      footer={plan.ads ? <AdSlot placement="invite" /> : null}
    />
  );
}
