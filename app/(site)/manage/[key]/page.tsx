import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { getInvitationByKey, q } from '@/lib/db';
import { buildEventTitle } from '@/lib/expiry';
import { stats } from '@/lib/service';
import { paymentMode } from '@/lib/payments';
import { effectivePlanId, isPricingEnabled } from '@/lib/plans';
import { siteUrl } from '@/lib/util';
import Dashboard, { type GuestLine, type OtherReply } from '@/components/Dashboard';
import AdSlot from '@/components/AdSlot';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Manage invitation', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function Manage({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ new?: string }> }) {
  const { key } = await params;
  const { new: isNew } = await searchParams;
  const inv = await getInvitationByKey(key);
  if (!inv) notFound();

  const guests = await q<any>(
    `SELECT id, guest_name AS name, side_group AS relationship, whatsapp_number AS phone,
            custom_note, sent_on AS sent_at, sent_via, invite_code AS code,
            open_count AS opens, last_opened_on AS last_open,
            reply_status AS reply, headcount AS people, rsvp_note AS note
       FROM r_invitation_guest
      WHERE invitation_id = $1 AND is_unlisted = 0
      ORDER BY created_on, guest_name`,
    [inv.id],
  );
  const others = await q<any>(
    `SELECT id, guest_name AS name, reply_status AS reply, headcount AS people, rsvp_note AS note, rsvp_on AS created_at
       FROM r_invitation_guest
      WHERE invitation_id = $1 AND is_unlisted = 1 AND reply_status IS NOT NULL
      ORDER BY rsvp_on DESC`,
    [inv.id],
  );
  const st = await stats(inv.id);
  const inviteUrl = `${siteUrl()}/invite/${inv.slug}`;
  const qr = await QRCode.toDataURL(inviteUrl, { margin: 1, width: 320 });

  const lines: GuestLine[] = guests.map((g: any) => ({
    id: String(g.id), name: g.name, relationship: g.relationship, phone: g.phone, customNote: g.custom_note ?? null, code: g.code,
    sentAt: g.sent_at ? new Date(g.sent_at).toISOString() : null,
    sentVia: g.sent_via ?? null,
    opens: Number(g.opens ?? 0), lastOpen: g.last_open ? new Date(g.last_open).toISOString() : null,
    reply: g.reply ?? null, people: g.people ?? null, note: g.note ?? null,
  }));
  const rest: OtherReply[] = others.map((o: any) => ({ id: String(o.id), name: o.name, reply: o.reply, people: o.people ?? 1, note: o.note }));

  const pricingEnabled = isPricingEnabled();
  const planId = effectivePlanId(inv.plan);
  const eventTitle = inv.event_title || buildEventTitle(inv.config);
  const apiBlastsUsed = Number((inv as unknown as { api_blasts_used?: number }).api_blasts_used ?? 0);

  return (
    <Dashboard
      manageKey={key}
      isNew={isNew === '1'}
      slug={inv.slug}
      plan={planId}
      pricingEnabled={pricingEnabled}
      occasion={inv.occasion}
      title={inv.config.names.join(' & ')}
      eventTitle={eventTitle}
      eventName={inv.config.events[0]?.name ?? 'the celebration'}
      apiBlastsUsed={apiBlastsUsed}
      inviteUrl={inviteUrl}
      qr={qr}
      guests={lines}
      others={rest}
      stats={st}
      payMode={paymentMode()}
      adNode={planId === 'free' ? <AdSlot placement="postsave" /> : null}
    />
  );
}
