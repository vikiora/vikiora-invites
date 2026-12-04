'use client';
import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ADDON_CATALOG,
  PLANS,
  calculateInvitationTotal,
  isGuestListUnlocked,
} from '@/lib/plans';
import type { InviteAddons, Occasion, PlanId } from '@/lib/types';
import GuestManager from './GuestManager';

export type GuestLine = {
  id: string;
  name: string;
  relationship: string | null;
  phone: string | null;
  customNote: string | null;
  maxHeadcount: number;
  source: string;
  sentAt: string | null;
  sentVia: string | null;
  code: string;
  opens: number;
  openedAt: string | null;
  lastOpen: string | null;
  reply: string | null;
  people: number | null;
  rsvpEvents: string[];
  note: string | null;
  rsvpSource: string | null;
  respondedAt: string | null;
};
export type OtherReply = { id: string; name: string; reply: string; people: number; note: string | null };
type Stats = { guests: number; openedGuests: number; views: number; yes: number; yesPeople: number; no: number; maybe: number };

type Props = {
  manageKey: string; isNew: boolean; slug: string; plan: PlanId; pricingEnabled: boolean;
  templateName: string; templatePriceInr: number; addons: InviteAddons;
  occasion: Occasion; title: string; eventTitle: string; eventDate: string; eventFunctions: string[]; eventName: string;
  inviteUrl: string; qr: string; guests: GuestLine[]; selfAdded: GuestLine[]; others: OtherReply[]; stats: Stats; payMode: 'mock' | 'razorpay' | 'off'; adNode: ReactNode;
};

const replyPill = (r: string | null) =>
  r === 'yes' ? <span className="pill ok">Coming</span> : r === 'no' ? <span className="pill no">Not coming</span> : r === 'maybe' ? <span className="pill warn">Maybe</span> : <span className="pill">No reply</span>;

async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

export default function Dashboard(p: Props) {
  const router = useRouter();
  const plan = PLANS[p.plan];
  const refresh = () => router.refresh();
  const [copied, setCopied] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [selectedAddons, setSelectedAddons] = useState<InviteAddons>({
    extraPhotos: Boolean(p.addons?.extraPhotos),
    guestList: Boolean(p.addons?.guestList),
    videoBundle: Boolean(p.addons?.videoBundle),
  });

  const toggleAddon = (k: 'extraPhotos' | 'guestList' | 'videoBundle') => {
    // Already-purchased add-ons stay locked on
    if (p.plan !== 'free' && p.addons?.[k]) return;
    setSelectedAddons((prev) => ({ ...prev, [k]: !prev[k] }));
  };

  const currentTotals = calculateInvitationTotal({ templatePriceInr: p.templatePriceInr, addons: p.addons });
  const nextTotals = calculateInvitationTotal({ templatePriceInr: p.templatePriceInr, addons: selectedAddons });
  const dueRupees = p.plan === 'free' ? nextTotals.total : Math.max(0, nextTotals.total - currentTotals.total);
  const hasAvailableAddons = !p.addons?.extraPhotos || !p.addons?.guestList || !p.addons?.videoBundle;
  const showCheckoutPanel = p.pricingEnabled && (p.plan === 'free' || hasAvailableAddons);
  const guestListReady = !p.pricingEnabled || isGuestListUnlocked(p.plan, p.addons);

  const flash = async (k: string, text: string) => { if (await copy(text)) { setCopied(k); setTimeout(() => setCopied(''), 1500); } };

  async function post(url: string, body: unknown, method = 'POST') {
    const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'Something went wrong.');
    return d;
  }

  async function paySelected() {
    if (dueRupees <= 0) return;
    setErr(''); setOk(''); setBusy(true);
    try {
      const o = await post('/api/pay/order', { key: p.manageKey, addons: selectedAddons });
      if (o.mode === 'mock') {
        await post('/api/pay/mock', { paymentId: o.paymentId });
        setOk(`Test mode: ₹${o.amount} unlocked without payment.`); refresh();
      } else {
        await new Promise<void>((resolve, reject) => {
          if ((window as any).Razorpay) return resolve();
          const s = document.createElement('script');
          s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = () => resolve(); s.onerror = () => reject(new Error('Could not load the payment window.'));
          document.body.appendChild(s);
        });
        const rz = new (window as any).Razorpay({
          key: o.keyId, order_id: o.orderId, amount: o.amount, currency: 'INR', name: p.templateName, description: o.label,
          handler: async (res: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
            try {
              await post('/api/pay/verify', { orderId: res.razorpay_order_id, paymentId: res.razorpay_payment_id, signature: res.razorpay_signature });
              setOk('Payment received. Your invitation & add-ons are unlocked.'); refresh();
            } catch (e) { setErr(e instanceof Error ? e.message : 'Payment could not be verified. If money was deducted, it will unlock shortly.'); }
          },
          theme: { color: '#7d1f3d' },
        });
        rz.open();
      }
    } catch (e) { setErr(e instanceof Error ? e.message : 'Payment failed.'); }
    setBusy(false);
  }

  async function remove() {
    setBusy(true);
    try { await post(`/api/invitations/${p.manageKey}`, {}, 'DELETE'); try { const l = JSON.parse(localStorage.getItem('my-invitations') || '[]').filter((x: { key: string }) => x.key !== p.manageKey); localStorage.setItem('my-invitations', JSON.stringify(l)); } catch { /* ignore */ } router.push('/'); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Could not delete.'); setBusy(false); }
  }

  const manageUrl = typeof window !== 'undefined' ? window.location.origin + `/manage/${p.manageKey}` : `/manage/${p.manageKey}`;
  const shareText = `You are invited: ${p.inviteUrl}`;

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div><div className="eyebrow">Manage invitation</div><h1 style={{ marginBottom: 0 }}>{p.title}</h1></div>
        {p.pricingEnabled && (
          <span className="pill">
            {p.plan === 'free' ? `Preview · ₹${p.templatePriceInr} to Publish` : `${p.templateName} · Paid`}
          </span>
        )}
      </div>

      {p.isNew && (
        <div className="notice ok" style={{ marginTop: 16 }}>
          <b>Your invitation is ready.</b> Save this page&apos;s address. It is the only way to manage your invitation, so bookmark it or send it to yourself on WhatsApp.
        </div>
      )}
      {err && <div className="notice bad" role="alert" style={{ marginTop: 16 }}>{err}</div>}
      {ok && <div className="notice ok" role="status" style={{ marginTop: 16 }}>{ok}</div>}

      <div className="panel">
        <h3>Share your invitation</h3>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="qr" src={p.qr} alt="QR code for the invitation. Print it on cards." />
          <div style={{ flex: 1, minWidth: 220 }}>
            <div className="linkbox"><span style={{ flex: 1 }}>{p.inviteUrl}</span><button className="btn small" onClick={() => flash('inv', p.inviteUrl)}>{copied === 'inv' ? 'Copied' : 'Copy'}</button></div>
            <div className="row" style={{ marginTop: 12 }}>
              <a className="btn wa small" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>
              <Link className="btn small" href={`/i/${p.slug}`} target="_blank">Open invitation</Link>
              <Link className="btn small" href={`/create?edit=${p.manageKey}`}>Edit</Link>
              <Link className="btn small primary" href={`/manage/${p.manageKey}/photos`}>Manage Photos &amp; Scenes</Link>
              <a className="btn small" href={`/api/keepsake/${p.manageKey}`}>⬇ Download Keepsake (.html)</a>
            </div>
            <p className="muted small" style={{ marginBottom: 0 }}>
              The link shows a large card in WhatsApp with the cover of your invitation. Uploaded photos are auto-cleaned 15 days after the event — use <b>Download Keepsake (.html)</b> anytime to keep a permanent offline copy.
            </p>
          </div>
        </div>
        <div className="linkbox" style={{ marginTop: 14 }}><span style={{ flex: 1 }}><b>Your private management link:</b> {manageUrl}</span><button className="btn small" onClick={() => flash('mng', manageUrl)}>{copied === 'mng' ? 'Copied' : 'Copy'}</button></div>
      </div>

      {showCheckoutPanel && (
        <div className="panel" style={{ borderColor: 'rgba(184, 137, 58, 0.45)', background: '#fffcf6' }}>
          <h3>{p.plan === 'free' ? `Publish ${p.templateName} (₹${p.templatePriceInr} One-Time)` : 'Optional Add-Ons'}</h3>
          {p.payMode === 'mock' && <div className="notice" style={{ marginBottom: 12 }}>Test mode. Checkout unlocks items without taking money.</div>}
          {p.payMode === 'off' && <div className="notice" style={{ marginBottom: 12 }}>Payments are not switched on yet.</div>}

          <div style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
            {(!p.addons?.videoBundle || p.plan === 'free') && (
              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, background: '#fff', border: '1px solid rgba(0,0,0,0.08)', cursor: 'pointer' }}>
                <span style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <input type="checkbox" checked={Boolean(selectedAddons.videoBundle)} onChange={() => toggleAddon('videoBundle')} style={{ marginTop: 3, width: 'auto' }} />
                  <span>
                    <strong>{ADDON_CATALOG.videoBundle.name}</strong> <span className="pill warn" style={{ fontSize: 11 }}>{ADDON_CATALOG.videoBundle.badge}</span>
                    <span className="muted small" style={{ display: 'block' }}>{ADDON_CATALOG.videoBundle.description}</span>
                  </span>
                </span>
                <strong>+{ADDON_CATALOG.videoBundle.priceLabel}</strong>
              </label>
            )}
            {(!p.addons?.guestList || p.plan === 'free') && (
              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, background: '#fff', border: '1px solid rgba(0,0,0,0.08)', cursor: 'pointer' }}>
                <span style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <input type="checkbox" checked={Boolean(selectedAddons.guestList)} onChange={() => toggleAddon('guestList')} style={{ marginTop: 3, width: 'auto' }} />
                  <span>
                    <strong>{ADDON_CATALOG.guestList.name}</strong>
                    <span className="muted small" style={{ display: 'block' }}>{ADDON_CATALOG.guestList.description}</span>
                  </span>
                </span>
                <strong>+{ADDON_CATALOG.guestList.priceLabel}</strong>
              </label>
            )}
            {(!p.addons?.extraPhotos || p.plan === 'free') && (
              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, background: '#fff', border: '1px solid rgba(0,0,0,0.08)', cursor: 'pointer' }}>
                <span style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <input type="checkbox" checked={Boolean(selectedAddons.extraPhotos)} onChange={() => toggleAddon('extraPhotos')} style={{ marginTop: 3, width: 'auto' }} />
                  <span>
                    <strong>{ADDON_CATALOG.extraPhotos.name} ({ADDON_CATALOG.extraPhotos.shortName})</strong>
                    <span className="muted small" style={{ display: 'block' }}>{ADDON_CATALOG.extraPhotos.description}</span>
                  </span>
                </span>
                <strong>+{ADDON_CATALOG.extraPhotos.priceLabel}</strong>
              </label>
            )}
          </div>

          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <strong>Total due now: ₹{dueRupees}</strong>
              {p.plan === 'free' && <span className="muted small" style={{ marginLeft: 8 }}>(Includes {p.templateName} ₹{p.templatePriceInr} + 5 photos)</span>}
            </div>
            <button
              type="button"
              className="btn primary"
              disabled={busy || dueRupees <= 0 || p.payMode === 'off'}
              onClick={paySelected}
            >
              {busy ? 'Opening checkout…' : `Pay ₹${dueRupees} by UPI`}
            </button>
          </div>
          {p.adNode}
        </div>
      )}

      {!guestListReady && (
        <div className="panel" style={{ borderColor: 'rgba(184, 137, 58, 0.35)' }}>
          <h3>Guest-List &amp; Personal Links (Optional Add-On · {ADDON_CATALOG.guestList.priceLabel})</h3>
          <p className="muted small" style={{ margin: '0 0 10px' }}>
            Your general invitation link works with unlimited views and open RSVP. Add the Guest-List Manager above to send personalized &ldquo;Dear Ramesh Mama&rdquo; links and track who opened your invite.
          </p>
        </div>
      )}

      <div className="panel">
        <h3>Replies</h3>
        {!plan.rsvp ? (
          <p className="muted" style={{ margin: 0 }}>Publish your invitation above to enable live RSVP tracking.</p>
        ) : (
          <div className="stats">
            <div className="stat"><b>{p.stats.yes}</b><span>coming ({p.stats.yesPeople} people)</span></div>
            <div className="stat"><b>{p.stats.no}</b><span>not coming</span></div>
            <div className="stat"><b>{p.stats.views}</b><span>times opened</span></div>
            {plan.personalLinks && <div className="stat"><b>{p.stats.openedGuests}/{p.stats.guests}</b><span>guests opened</span></div>}
          </div>
        )}
        {p.others.length > 0 && (
          <div className="table-wrap"><table>
            <thead><tr><th>Name</th><th>Reply</th><th>People</th><th>Note</th></tr></thead>
            <tbody>{p.others.map((o) => (<tr key={o.id}><td>{o.name}</td><td>{replyPill(o.reply)}</td><td>{o.people}</td><td>{o.note}</td></tr>))}</tbody>
          </table></div>
        )}
      </div>

      {guestListReady && (
        <GuestManager
          manageKey={p.manageKey}
          slug={p.slug}
          hostNames={p.title}
          eventTitle={p.eventTitle}
          eventDate={p.eventDate}
          eventFunctions={p.eventFunctions}
          siteOrigin={p.inviteUrl.replace(/\/(i|invite)\/[^/]+$/, '')}
          initialPlan={p.plan}
          guests={p.guests}
          initialSelfAdded={p.selfAdded}
        />
      )}

      <div className="panel">
        <h3>Delete this invitation</h3>
        <p className="muted small" style={{ marginTop: 0 }}>Removes the invitation, guest list, replies and photos for good. This cannot be undone.</p>
        {!confirmDelete ? (
          <button className="btn danger small" onClick={() => setConfirmDelete(true)}>Delete invitation</button>
        ) : (
          <div className="row"><button className="btn danger small" disabled={busy} onClick={remove}>Yes, delete everything</button><button className="btn small" onClick={() => setConfirmDelete(false)}>Keep it</button></div>
        )}
      </div>
    </>
  );
}
