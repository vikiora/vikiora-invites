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
    `SELECT g.id, g.name, g.relationship, g.phone, g.custom_note, g.sent_at, g.sent_via, g.code,
            (SELECT count(*) FROM events e WHERE e.guest_id=g.id AND e.type='opened') AS opens,
            (SELECT max(e.created_at) FROM events e WHERE e.guest_id=g.id AND e.type='opened') AS last_open,
            r.reply, r.people, r.note
       FROM guests g LEFT JOIN rsvps r ON r.guest_id=g.id
      WHERE g.invitation_id=$1 ORDER BY g.created_at, g.name`,
    [inv.id],
  );
  const others = await q<any>(`SELECT id, name, reply, people, note, created_at FROM rsvps WHERE invitation_id=$1 AND guest_id IS NULL ORDER BY created_at DESC`, [inv.id]);
  const st = await stats(inv.id);
  const inviteUrl = `${siteUrl()}/invite/${inv.slug}`;
  const qr = await QRCode.toDataURL(inviteUrl, { margin: 1, width: 320 });

  const lines: GuestLine[] = guests.map((g: any) => ({
    id: g.id, name: g.name, relationship: g.relationship, phone: g.phone, customNote: g.custom_note ?? null, code: g.code,
    sentAt: g.sent_at ? new Date(g.sent_at).toISOString() : null,
    sentVia: g.sent_via ?? null,
    opens: Number(g.opens), lastOpen: g.last_open ? new Date(g.last_open).toISOString() : null,
    reply: g.reply ?? null, people: g.people ?? null, note: g.note ?? null,
  }));
  const rest: OtherReply[] = others.map((o: any) => ({ id: o.id, name: o.name, reply: o.reply, people: o.people, note: o.note }));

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
