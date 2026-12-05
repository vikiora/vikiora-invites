import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { getGuestByToken, getInvitationById, q } from '@/lib/db';
import { buildEventTitle, computeExpiresAt, isInvitationExpired, resolveLastEventDate } from '@/lib/expiry';
import { isLinkPreviewCrawler } from '@/lib/guest-utils';
import { TRACKS } from '@/lib/music';
import { PLANS, effectivePlanId, isPricingEnabled } from '@/lib/plans';
import { getAllTemplateRecords, getTemplate } from '@/lib/templates';
import { BRAND } from '@/lib/brand';
import { siteUrl } from '@/lib/util';
import TemplateRenderer from '@/components/TemplateRenderer';
import CelebrationConcluded from '@/components/CelebrationConcluded';
import TokenRsvpPanel from '@/components/TokenRsvpPanel';
import AdSlot from '@/components/AdSlot';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ token: string }> };

function formatInviteDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

function mapDbReply(r: string | null): 'attending' | 'not_attending' | 'maybe' | null {
  if (r === 'yes') return 'attending';
  if (r === 'no') return 'not_attending';
  if (r === 'maybe') return 'maybe';
  return null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const guest = await getGuestByToken(token);
  if (!guest) return { title: 'Invitation not found', robots: { index: false, follow: false } };
  const inv = await getInvitationById(guest.invitation_id);
  if (!inv) return { title: 'Invitation not found', robots: { index: false, follow: false } };

  const base = siteUrl();
  if (isInvitationExpired(inv)) {
    const preserved = inv.event_title || buildEventTitle(inv.config);
    return {
      title: `${preserved} — Celebration Concluded`,
      description: 'This celebration has concluded.',
      robots: { index: false, follow: false },
    };
  }

  const c = inv.config;
  const names = c.names.join(' & ');
  const title = c.occasion === 'birthday' ? `${names}'s Birthday Invitation` : `${names} · Invitation`;
  const datePart = formatInviteDate(c.dateTime);
  const description = [datePart, c.venue?.name].filter(Boolean).join(' · ') || 'Open your personalized invitation & RSVP.';
  const ogImage = `${base}/i/${inv.slug}/opengraph-image`;

  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      title,
      description,
      url: `${base}/r/${encodeURIComponent(token)}`,
      siteName: BRAND,
      type: 'website',
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function TokenInvitePage({ params }: Props) {
  const { token } = await params;
  const guest = await getGuestByToken(token);
  if (!guest) notFound();

  const inv = await getInvitationById(guest.invitation_id);
  if (!inv) notFound();

  if (isInvitationExpired(inv)) {
    return <CelebrationConcluded eventTitle={inv.event_title || buildEventTitle(inv.config)} />;
  }

  // Block personal guest links on unpaid draft invitations until checkout completes.
  if (isPricingEnabled() && inv.plan === 'free') {
    return (
      <main style={{ minHeight: '80vh', display: 'grid', placeItems: 'center', padding: 24, background: '#fcf8f3' }}>
        <div
          style={{
            maxWidth: 460,
            width: '100%',
            background: '#ffffff',
            borderRadius: 20,
            padding: '32px 28px',
            border: '1px solid #e9dacb',
            textAlign: 'center',
            boxShadow: '0 14px 36px rgba(35, 19, 27, 0.08)',
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#b8893a', marginBottom: 8 }}>
            Draft Preview Only
          </div>
          <h1 style={{ margin: '0 0 10px', fontSize: 28, color: '#23131b' }}>
            This invitation is not published yet
          </h1>
          <p style={{ margin: '0 0 22px', color: '#6e5861', fontSize: 15, lineHeight: 1.6 }}>
            The host is still finalizing this invitation. Once published, your personalized invite will open automatically at this link.
          </p>
          <a
            href="/account"
            style={{
              display: 'inline-block',
              padding: '11px 22px',
              borderRadius: 999,
              background: '#6e1834',
              color: '#ffffff',
              textDecoration: 'none',
              fontWeight: 600,
              fontSize: 14.5,
            }}
          >
            Host Sign In to Publish →
          </a>
        </div>
      </main>
    );
  }

  // Record open only for real human browsers — ignore WhatsApp/Facebook/bot link-preview crawlers
  const hdrs = await headers();
  const ua = hdrs.get('user-agent') || '';
  if (!isLinkPreviewCrawler(ua)) {
    await Promise.all([
      q(
        `UPDATE r_invitation_guest
            SET opened_at = COALESCE(opened_at, CURRENT_TIMESTAMP),
                last_opened_on = CURRENT_TIMESTAMP,
                open_count = open_count + 1
          WHERE id = $1`,
        [guest.id],
      ),
      q(`UPDATE m_invitation SET view_count = view_count + 1 WHERE id = $1`, [inv.id]),
    ]).catch(() => {});
  }

  const tpl = getTemplate(inv.config.template) ?? getAllTemplateRecords()[0];
  if (!tpl) notFound();
  const planId = effectivePlanId(inv.plan);
  const plan = PLANS[planId];

  const expiresAtIso = inv.expires_at
    ? new Date(inv.expires_at).toISOString()
    : computeExpiresAt({
        planId,
        createdAt: inv.created_at,
        lastEventDate: resolveLastEventDate(inv.config),
      }).toISOString();

  const eventNames = (inv.config.events || []).map((e) => e.name).filter(Boolean);
  const lastEventDate = resolveLastEventDate(inv.config);
  const deadlinePassed = lastEventDate.getTime() + 86_400_000 < Date.now();
  const mappedReply = mapDbReply(guest.reply_status);

  return (
    <TemplateRenderer
      rawHtml={tpl.html}
      config={inv.config}
      plan={planId}
      slug={inv.slug}
      guest={{ name: guest.guest_name, relationship: guest.side_group, code: guest.invite_code }}
      mode="live"
      skipOpenTrack
      tracks={TRACKS}
      expiresAt={expiresAtIso}
      footer={
        <>
          <TokenRsvpPanel
            token={guest.invite_code}
            guestName={guest.guest_name}
            maxHeadcount={Math.max(1, Number(guest.max_headcount || 1))}
            events={eventNames}
            deadlinePassed={deadlinePassed}
            initialResponse={
              mappedReply
                ? {
                    status: mappedReply,
                    headcount: Number(guest.headcount ?? 1),
                    events: Array.isArray(guest.rsvp_events) ? guest.rsvp_events : [],
                    note: guest.rsvp_note || '',
                    respondedAt: guest.rsvp_on,
                  }
                : null
            }
          />
          {plan.ads ? <AdSlot placement="invite" /> : null}
        </>
      }
    />
  );
}
