import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { getSessionUser } from '@/lib/auth';
import { getInvitationByKey, q } from '@/lib/db';
import { buildEventTitle } from '@/lib/expiry';
import { stats } from '@/lib/service';
import { paymentMode } from '@/lib/payments';
import { effectivePlanId, isPricingEnabled } from '@/lib/plans';
import { getTemplate } from '@/lib/templates';
import { getVideoTemplates } from '@/lib/video-templates';
import { siteUrl } from '@/lib/util';
import Dashboard, { type GuestLine, type OtherReply } from '@/components/Dashboard';
import AdSlot from '@/components/AdSlot';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Manage invitation', robots: { index: false, follow: false }, referrer: 'no-referrer' };

function fmtEventDate(iso: string | null | undefined): string {
  if (!iso) return '';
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

export default async function Manage({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ new?: string }> }) {
  const { key } = await params;
  const { new: isNew } = await searchParams;
  const inv = await getInvitationByKey(key);
  if (!inv) notFound();
  const sessionUser = await getSessionUser();

  const rows = await q<any>(
    `SELECT id, guest_name AS name, side_group AS relationship, whatsapp_number AS phone,
            custom_note, COALESCE(max_headcount, 1) AS max_headcount,
            COALESCE(source, 'imported') AS source, is_unlisted,
            sent_on AS sent_at, sent_via, invite_code AS code,
            open_count AS opens, opened_at, last_opened_on AS last_open,
            reply_status AS reply, headcount AS people, rsvp_events,
            rsvp_note AS note, rsvp_source, rsvp_on AS responded_at
       FROM r_invitation_guest
      WHERE invitation_id = $1
      ORDER BY created_on ASC, guest_name ASC`,
    [inv.id],
  );

  const pricingEnabled = isPricingEnabled();
  const planId = effectivePlanId(inv.plan);
  const isPaid = !pricingEnabled || inv.plan !== 'free';

  const mapLine = (g: any): GuestLine => ({
    id: String(g.id),
    name: g.name,
    relationship: g.relationship ?? null,
    phone: g.phone ?? null,
    customNote: g.custom_note ?? null,
    maxHeadcount: Number(g.max_headcount ?? 1),
    source: g.source || (Number(g.is_unlisted) === 1 ? 'self_added' : 'imported'),
    code: isPaid ? (g.code || '') : '',
    sentAt: g.sent_at ? new Date(g.sent_at).toISOString() : null,
    sentVia: g.sent_via ?? null,
    opens: Number(g.opens ?? 0),
    openedAt: g.opened_at ? new Date(g.opened_at).toISOString() : null,
    lastOpen: g.last_open ? new Date(g.last_open).toISOString() : null,
    reply: g.reply ?? null,
    people: g.people !== null && g.people !== undefined ? Number(g.people) : null,
    rsvpEvents: Array.isArray(g.rsvp_events) ? g.rsvp_events : [],
    note: g.note ?? null,
    rsvpSource: g.rsvp_source ?? null,
    respondedAt: g.responded_at ? new Date(g.responded_at).toISOString() : null,
  });

  const lines: GuestLine[] = rows.filter((r: any) => Number(r.is_unlisted) === 0 && r.source !== 'self_added').map(mapLine);
  const selfAdded: GuestLine[] = rows.filter((r: any) => Number(r.is_unlisted) === 1 || r.source === 'self_added').map(mapLine);
  const rest: OtherReply[] = selfAdded
    .filter((o) => !!o.reply)
    .map((o) => ({ id: o.id, name: o.name, reply: o.reply || 'yes', people: o.people ?? 1, note: o.note }));

  const st = await stats(inv.id);
  const inviteUrl = `${siteUrl()}/invite/${inv.slug}`;
  const qr = await QRCode.toDataURL(inviteUrl, { margin: 1, width: 320 });
  const tpl = getTemplate(inv.config.template);
  const templateName = tpl?.name || inv.config.template;
  const templatePriceInr = tpl?.priceInr ?? 149;
  const addons = inv.config.addons ?? {};
  const videoTemplates = getVideoTemplates();
  const validityLabel = addons.extraPhotos || addons.videoBundle ? 'Event Date + 60 days' : 'Event Date + 30 days';
  const eventTitle = inv.event_title || buildEventTitle(inv.config);
  const hostNames = inv.config.names.join(' & ');
  const eventDate = fmtEventDate(inv.config.dateTime);
  const eventFunctions = (inv.config.events || []).map((e) => e.name).filter(Boolean);

  return (
    <Dashboard
      manageKey={key}
      isNew={isNew === '1'}
      slug={inv.slug}
      plan={planId}
      isPaid={isPaid}
      isSignedIn={Boolean(sessionUser)}
      pricingEnabled={pricingEnabled}
      templateName={templateName}
      templatePriceInr={templatePriceInr}
      addons={addons}
      videoTemplates={videoTemplates}
      validityLabel={validityLabel}
      occasion={inv.occasion}
      title={hostNames}
      eventTitle={eventTitle}
      eventDate={eventDate}
      eventFunctions={eventFunctions}
      eventName={inv.config.events[0]?.name ?? 'the celebration'}
      inviteUrl={inviteUrl}
      qr={qr}
      guests={lines}
      selfAdded={selfAdded}
      others={rest}
      stats={st}
      payMode={paymentMode()}
      adNode={planId === 'free' ? <AdSlot key="postsave-ad" placement="postsave" /> : null}
    />
  );
}
