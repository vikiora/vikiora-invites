'use client';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ADDON_CATALOG,
  INCLUDED_TEMPLATE_PHOTOS,
  calculateInvitationTotal,
  isGuestListUnlocked,
} from '@/lib/plans';
import type { VideoTemplateMeta } from '@/lib/video-templates';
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
  manageKey: string;
  isNew: boolean;
  slug: string;
  plan: PlanId;
  isPaid: boolean;
  isSignedIn: boolean;
  pricingEnabled: boolean;
  templateName: string;
  templatePriceInr: number;
  addons: InviteAddons;
  videoTemplates: VideoTemplateMeta[];
  validityLabel: string;
  occasion: Occasion;
  title: string;
  eventTitle: string;
  eventDate: string;
  eventFunctions: string[];
  eventName: string;
  inviteUrl: string;
  qr: string;
  guests: GuestLine[];
  selfAdded: GuestLine[];
  others: OtherReply[];
  stats: Stats;
  payMode: 'mock' | 'razorpay' | 'off';
  adNode: ReactNode;
};

const replyPill = (r: string | null, people?: number | null) =>
  r === 'yes' ? (
    <span className="pill ok">Attending{people ? ` · ${people}` : ''}</span>
  ) : r === 'no' ? (
    <span className="pill no">Not coming</span>
  ) : r === 'maybe' ? (
    <span className="pill warn">Maybe</span>
  ) : (
    <span className="pill">Pending</span>
  );

function fmtWhen(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

export default function Dashboard(p: Props) {
  const router = useRouter();
  const refresh = () => router.refresh();
  const [copied, setCopied] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [rsvpFilter, setRsvpFilter] = useState<'all' | 'yes' | 'maybe' | 'no'>('all');
  const [showPrepGuests, setShowPrepGuests] = useState(p.guests.length > 0);
  const [prepGuestCount, setPrepGuestCount] = useState(p.guests.length);

  const addonStorageKey = `vikiora_checkout_addons:${p.manageKey}`;
  const [selectedAddons, setSelectedAddons] = useState<InviteAddons>({
    extraPhotos: Boolean(p.addons?.extraPhotos),
    guestList: Boolean(p.addons?.guestList),
    videoBundle: Boolean(p.addons?.videoBundle),
    videoTemplateId: p.addons?.videoTemplateId || p.videoTemplates[0]?.id || null,
  });

  // Restore any unchecked/checked checkout selections across page refreshes (never uncheck already-paid addons)
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(addonStorageKey);
      if (!raw) return;
      const saved = JSON.parse(raw) as InviteAddons;
      if (!saved || typeof saved !== 'object') return;
      setSelectedAddons((prev) => ({
        extraPhotos: Boolean((p.isPaid && p.addons?.extraPhotos) || saved.extraPhotos),
        guestList: Boolean((p.isPaid && p.addons?.guestList) || saved.guestList),
        videoBundle: Boolean((p.isPaid && p.addons?.videoBundle) || saved.videoBundle),
        videoTemplateId: saved.videoTemplateId || prev.videoTemplateId || p.videoTemplates[0]?.id || null,
      }));
    } catch {
      /* ignore sessionStorage errors */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addonStorageKey]);

  const updateSelectedAddons = (updater: (prev: InviteAddons) => InviteAddons) => {
    setSelectedAddons((prev) => {
      const next = updater(prev);
      try {
        window.sessionStorage.setItem(addonStorageKey, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const toggleAddon = (k: 'extraPhotos' | 'guestList' | 'videoBundle') => {
    if (p.isPaid && p.addons?.[k]) return;
    updateSelectedAddons((prev) => {
      const nextVal = !prev[k];
      return {
        ...prev,
        [k]: nextVal,
        ...(k === 'videoBundle' && nextVal && !prev.videoTemplateId && p.videoTemplates[0]
          ? { videoTemplateId: p.videoTemplates[0].id }
          : {}),
      };
    });
  };

  const selectVideo = (videoId: string) => {
    updateSelectedAddons((prev) => ({ ...prev, videoBundle: true, videoTemplateId: videoId }));
  };

  const currentTotals = calculateInvitationTotal({ templatePriceInr: p.templatePriceInr, addons: p.addons });
  const nextTotals = calculateInvitationTotal({ templatePriceInr: p.templatePriceInr, addons: selectedAddons });
  const dueRupees = !p.isPaid ? nextTotals.total : Math.max(0, nextTotals.total - currentTotals.total);
  const hasUnpurchasedAddons = !p.addons?.extraPhotos || !p.addons?.guestList || !p.addons?.videoBundle;
  const guestListReady = p.isPaid && (!p.pricingEnabled || isGuestListUnlocked(p.plan, p.addons));

  const bundledVideo = useMemo(() => {
    if (!p.addons?.videoBundle) return null;
    return p.videoTemplates.find((v) => v.id === p.addons?.videoTemplateId) || p.videoTemplates[0] || null;
  }, [p.addons?.videoBundle, p.addons?.videoTemplateId, p.videoTemplates]);

  // Unified modern RSVP list combining named guests + open-link replies
  const allRsvps = useMemo(() => {
    const combined = [...p.guests, ...p.selfAdded].filter((g) => Boolean(g.reply));
    return combined.sort((a, b) => {
      const ta = a.respondedAt ? Date.parse(a.respondedAt) : 0;
      const tb = b.respondedAt ? Date.parse(b.respondedAt) : 0;
      return tb - ta;
    });
  }, [p.guests, p.selfAdded]);

  const filteredRsvps = useMemo(() => {
    if (rsvpFilter === 'all') return allRsvps;
    return allRsvps.filter((g) => g.reply === rsvpFilter);
  }, [allRsvps, rsvpFilter]);

  const flash = async (k: string, text: string) => {
    if (await copy(text)) {
      setCopied(k);
      setTimeout(() => setCopied(''), 1500);
    }
  };

  async function post(url: string, body: unknown, method = 'POST') {
    const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'Something went wrong.');
    return d;
  }

  async function paySelected() {
    if (dueRupees <= 0) return;
    setErr('');
    setOk('');
    setBusy(true);
    try {
      const o = await post('/api/pay/order', { key: p.manageKey, addons: selectedAddons });
      if (o.mode === 'mock') {
        await post('/api/pay/mock', { paymentId: o.paymentId });
        try { window.sessionStorage.removeItem(addonStorageKey); } catch { /* ignore */ }
        setOk(`Payment confirmed (Test Mode · ₹${o.amount}). Your live invitation link is now unlocked!`);
        refresh();
      } else {
        await new Promise<void>((resolve, reject) => {
          if ((window as any).Razorpay) return resolve();
          const s = document.createElement('script');
          s.src = 'https://checkout.razorpay.com/v1/checkout.js';
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('Could not load the payment window.'));
          document.body.appendChild(s);
        });
        const rz = new (window as any).Razorpay({
          key: o.keyId,
          order_id: o.orderId,
          amount: o.amount,
          currency: 'INR',
          name: p.templateName,
          description: o.label,
          handler: async (res: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
            try {
              await post('/api/pay/verify', {
                orderId: res.razorpay_order_id,
                paymentId: res.razorpay_payment_id,
                signature: res.razorpay_signature,
              });
              try { window.sessionStorage.removeItem(addonStorageKey); } catch { /* ignore */ }
              setOk('Payment received! Your live invitation link & add-ons are now unlocked.');
              refresh();
            } catch (e) {
              setErr(e instanceof Error ? e.message : 'Payment could not be verified. If money was deducted, it will unlock shortly.');
            } finally {
              setBusy(false);
            }
          },
          modal: {
            ondismiss: () => setBusy(false),
          },
          theme: { color: '#6e1834' },
        });
        rz.on('payment.failed', (resp: any) => {
          setErr(resp?.error?.description || 'Payment failed or was cancelled. Please try again.');
          setBusy(false);
        });
        rz.open();
        return;
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Payment failed.');
    }
    setBusy(false);
  }

  function exportRsvpsCsv() {
    const header = ['Name', 'Reply', 'People', 'Functions', 'Note', 'Replied At'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = allRsvps.map((g) => [
      esc(g.name),
      esc(g.reply === 'yes' ? 'Attending' : g.reply === 'no' ? 'Not Coming' : 'Maybe'),
      esc(g.people ?? 1),
      esc((g.rsvpEvents || []).join('; ')),
      esc(g.note || ''),
      esc(fmtWhen(g.respondedAt)),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${p.slug}-rsvps.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function remove() {
    setBusy(true);
    try {
      await post(`/api/invitations/${p.manageKey}`, {}, 'DELETE');
      try {
        const l = JSON.parse(localStorage.getItem('my-invitations') || '[]').filter((x: { key: string }) => x.key !== p.manageKey);
        localStorage.setItem('my-invitations', JSON.stringify(l));
      } catch { /* ignore */ }
      router.push('/account');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not delete.');
      setBusy(false);
    }
  }

  const shareText = `You are warmly invited to ${p.eventTitle}: ${p.inviteUrl}`;

  // Reusable add-on checklist UI (used in both Unpaid Checkout and Post-Publish Add-On Upgrade)
  const renderAddonList = (onlyUnpurchased: boolean) => (
    <div style={{ display: 'grid', gap: 10, marginBottom: 14 }}>
      {(!onlyUnpurchased || !p.addons?.videoBundle) && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 12,
            background: selectedAddons.videoBundle ? '#fdf2f5' : '#ffffff',
            border: selectedAddons.videoBundle ? '1px solid rgba(110,24,52,0.4)' : '1px solid var(--line)',
          }}
        >
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
            <span style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <input
                type="checkbox"
                checked={Boolean(selectedAddons.videoBundle)}
                onChange={() => toggleAddon('videoBundle')}
                style={{ marginTop: 3, width: 'auto' }}
              />
              <span>
                <strong>{ADDON_CATALOG.videoBundle.name}</strong>{' '}
                <span className="pill warn" style={{ fontSize: 11 }}>{ADDON_CATALOG.videoBundle.badge}</span>
                <span className="muted small" style={{ display: 'block' }}>{ADDON_CATALOG.videoBundle.description}</span>
              </span>
            </span>
            <span style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
              <strong>+{ADDON_CATALOG.videoBundle.priceLabel}</strong>
              <span className="muted small" style={{ display: 'block', textDecoration: 'line-through' }}>
                ₹{ADDON_CATALOG.videoBundle.regularPrice}
              </span>
            </span>
          </label>

          {selectedAddons.videoBundle && p.videoTemplates.length > 0 && (
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px dashed rgba(110,24,52,0.2)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
              {p.videoTemplates.map((v) => {
                const chosen = (selectedAddons.videoTemplateId || p.videoTemplates[0]?.id) === v.id;
                return (
                  <div
                    key={v.id}
                    onClick={() => selectVideo(v.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') selectVideo(v.id); }}
                    style={{
                      display: 'flex',
                      gap: 10,
                      alignItems: 'center',
                      padding: 8,
                      borderRadius: 10,
                      background: '#fff',
                      border: chosen ? '2px solid #6e1834' : '1px solid var(--line)',
                      cursor: 'pointer',
                    }}
                  >
                    <video
                      src={v.videoUrl}
                      muted
                      loop
                      autoPlay
                      playsInline
                      preload="metadata"
                      style={{ width: 60, height: 44, objectFit: 'cover', borderRadius: 6, flexShrink: 0 }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{v.name}</div>
                      <div className="muted" style={{ fontSize: 11.5 }}>{v.badge}</div>
                    </div>
                    <span style={{ color: chosen ? '#6e1834' : '#ccc' }}>{chosen ? '●' : '○'}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {(!onlyUnpurchased || !p.addons?.guestList) && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 12,
            background: selectedAddons.guestList ? '#fdf9ee' : '#ffffff',
            border: selectedAddons.guestList ? '1px solid rgba(184,137,58,0.5)' : '1px solid var(--line)',
          }}
        >
          <label
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              cursor: 'pointer',
            }}
          >
            <span style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <input
                type="checkbox"
                checked={Boolean(selectedAddons.guestList)}
                onChange={() => toggleAddon('guestList')}
                style={{ marginTop: 3, width: 'auto' }}
              />
              <span>
                <strong>{ADDON_CATALOG.guestList.name}</strong>
                <span className="muted small" style={{ display: 'block' }}>{ADDON_CATALOG.guestList.description}</span>
              </span>
            </span>
            <strong style={{ whiteSpace: 'nowrap' }}>+{ADDON_CATALOG.guestList.priceLabel}</strong>
          </label>

          {!p.isPaid && selectedAddons.guestList && (
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px dashed rgba(184,137,58,0.35)' }}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span className="muted small">
                  <strong>Optional:</strong> Prepare or reuse a previous guest list now, or skip and upload/edit anytime after payment.
                  {prepGuestCount > 0 && (
                    <span className="pill ok" style={{ marginLeft: 8 }}>
                      {prepGuestCount} guest{prepGuestCount === 1 ? '' : 's'} ready
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  className="btn small"
                  onClick={() => setShowPrepGuests((v) => !v)}
                >
                  {showPrepGuests
                    ? 'Hide Guest List Form'
                    : prepGuestCount > 0
                      ? `Review / Edit Guests (${prepGuestCount})`
                      : 'Upload / Reuse Guest List (Optional)'}
                </button>
              </div>
              {showPrepGuests && (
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
                  mode="prep"
                  onGuestCountChange={setPrepGuestCount}
                />
              )}
            </div>
          )}
        </div>
      )}

      {(!onlyUnpurchased || !p.addons?.extraPhotos) && (
        <label
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            padding: '12px 14px',
            borderRadius: 12,
            background: selectedAddons.extraPhotos ? '#fdf9ee' : '#ffffff',
            border: selectedAddons.extraPhotos ? '1px solid rgba(184,137,58,0.5)' : '1px solid var(--line)',
            cursor: 'pointer',
          }}
        >
          <span style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <input
              type="checkbox"
              checked={Boolean(selectedAddons.extraPhotos)}
              onChange={() => toggleAddon('extraPhotos')}
              style={{ marginTop: 3, width: 'auto' }}
            />
            <span>
              <strong>{ADDON_CATALOG.extraPhotos.name} ({ADDON_CATALOG.extraPhotos.shortName})</strong>
              <span className="muted small" style={{ display: 'block' }}>{ADDON_CATALOG.extraPhotos.description}</span>
            </span>
          </span>
          <strong style={{ whiteSpace: 'nowrap' }}>+{ADDON_CATALOG.extraPhotos.priceLabel}</strong>
        </label>
      )}
    </div>
  );

  return (
    <div style={{ paddingTop: 18, paddingBottom: 42 }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div className="eyebrow">{p.isPaid ? 'Published Invitation' : 'Draft · Payment Required to Publish'}</div>
          <h1 style={{ margin: '4px 0 0' }}>{p.title}</h1>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <Link href="/account" className="btn small">← My Account</Link>
          <span className={`pill ${p.isPaid ? 'ok' : 'warn'}`} style={{ fontWeight: 700 }}>
            {p.isPaid ? `${p.templateName} · Live` : `Unpaid Draft · ₹${dueRupees}`}
          </span>
        </div>
      </div>

      {err && <div className="notice bad" role="alert" style={{ marginTop: 16 }}>{err}</div>}
      {ok && <div className="notice ok" role="status" style={{ marginTop: 16 }}>{ok}</div>}

      {/* =====================================================================
          STATE A: UNPAID DRAFT — Strict Pay-Before-Share Gate (NO share/copy/QR)
         ===================================================================== */}
      {!p.isPaid ? (
        <div className="panel" style={{ marginTop: 18, borderColor: 'rgba(110, 24, 52, 0.35)', background: '#fffcf7' }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
            <div>
              <div className="eyebrow" style={{ marginBottom: 4 }}>Step 2 of 2 · Complete Payment to Publish</div>
              <h2 style={{ margin: '0 0 6px', fontSize: 24 }}>Unlock &amp; Publish Your Invitation</h2>
              <p className="muted small" style={{ margin: 0, maxWidth: '62ch' }}>
                Your draft is saved safely in your account. Complete one-time payment below to generate your live shareable WhatsApp link, QR code, and RSVP dashboard.
              </p>
            </div>
            <Link href={`/create?edit=${p.manageKey}`} className="btn small">
              ← Edit Details
            </Link>
          </div>

          {p.payMode === 'mock' && (
            <div className="notice" style={{ marginBottom: 14 }}>
              <strong>Test Mode Active:</strong> Clicking Pay unlocks your live invitation immediately without taking real money.
            </div>
          )}
          {p.payMode === 'off' && (
            <div className="notice bad" style={{ marginBottom: 14 }}>
              Payments are currently turned off on this server.
            </div>
          )}

          {/* Base template line item */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '12px 14px',
              borderRadius: 12,
              background: '#ffffff',
              border: '1px solid var(--line)',
              marginBottom: 12,
            }}
          >
            <div>
              <strong>{p.templateName}</strong>
              <div className="muted small">
                Ad-free live WhatsApp link · Unlimited views · {INCLUDED_TEMPLATE_PHOTOS} photos included · Maps, Music &amp; Live RSVP · {p.validityLabel}
              </div>
            </div>
            <strong style={{ fontSize: 18 }}>₹{p.templatePriceInr}</strong>
          </div>

          {renderAddonList(false)}

          <div
            className="row"
            style={{
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 14,
              flexWrap: 'wrap',
              paddingTop: 14,
              borderTop: '1px solid var(--line)',
            }}
          >
            <div>
              <div style={{ fontSize: 13 }} className="muted">One-Time Total (No Subscription)</div>
              <div style={{ fontSize: 26, fontWeight: 700, color: '#23131b' }}>
                ₹{dueRupees}
                {nextTotals.savings > 0 && (
                  <span className="pill ok" style={{ marginLeft: 10, fontSize: 12, verticalAlign: 'middle' }}>
                    Save ₹{nextTotals.savings}
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              className="btn primary lg"
              disabled={busy || dueRupees <= 0 || p.payMode === 'off'}
              onClick={paySelected}
            >
              {busy ? 'Opening checkout…' : `Pay ₹${dueRupees} by UPI & Publish →`}
            </button>
          </div>
          {p.adNode}
        </div>
      ) : (
        /* =====================================================================
           STATE B: PAID & PUBLISHED — Share, Video Bundle, Modern RSVP & Guests
           ===================================================================== */
        <>
          {/* 1. Share Card */}
          <div className="panel" style={{ marginTop: 18 }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Share Your Live Invitation</h3>
              <span className="muted small">Active until {p.validityLabel}</span>
            </div>
            <div className="row" style={{ alignItems: 'flex-start', gap: 18 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="qr" src={p.qr} alt="QR code for the invitation. Print it on cards." />
              <div style={{ flex: 1, minWidth: 240 }}>
                <div className="linkbox">
                  <span style={{ flex: 1 }}>{p.inviteUrl}</span>
                  <button className="btn small" onClick={() => flash('inv', p.inviteUrl)}>
                    {copied === 'inv' ? 'Copied!' : 'Copy Link'}
                  </button>
                </div>
                <div className="row" style={{ marginTop: 12, gap: 8, flexWrap: 'wrap' }}>
                  <a
                    className="btn wa small"
                    href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Share on WhatsApp
                  </a>
                  <Link className="btn small" href={`/i/${p.slug}`} target="_blank">
                    Open Live Invite ↗
                  </Link>
                  <Link className="btn small" href={`/create?edit=${p.manageKey}`}>
                    Edit Details
                  </Link>
                </div>
                <p className="muted small" style={{ margin: '10px 0 0' }}>
                  Sharing this link shows a rich WhatsApp preview card with your names &amp; event details. Active until {p.validityLabel}.
                </p>
              </div>
            </div>
          </div>

          {/* 2. Bundled HD Video Invite Card (when purchased) */}
          {bundledVideo && (
            <div className="panel" style={{ borderColor: 'rgba(110, 24, 52, 0.3)', background: '#fff8fa' }}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 14, alignItems: 'center', flex: '1 1 280px' }}>
                  <video
                    src={bundledVideo.videoUrl}
                    muted
                    loop
                    autoPlay
                    playsInline
                    preload="metadata"
                    style={{ width: 88, height: 62, objectFit: 'cover', borderRadius: 10, flexShrink: 0 }}
                  />
                  <div>
                    <span className="pill ok" style={{ marginBottom: 4 }}>Bundle Included</span>
                    <h3 style={{ margin: '4px 0 2px' }}>{bundledVideo.name} — HD Video Invite</h3>
                    <p className="muted small" style={{ margin: 0 }}>{bundledVideo.badge}</p>
                  </div>
                </div>
                <Link href={`/videos/${bundledVideo.id}`} className="btn primary small">
                  Customize &amp; Download Video →
                </Link>
              </div>
            </div>
          )}

          {/* 3. Modern Unified RSVP & Attendance Dashboard (visible after sign-in) */}
          {p.isSignedIn ? (
          <div className="panel">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
              <div>
                <h3 style={{ margin: 0 }}>RSVP &amp; Attendance Dashboard</h3>
                <p className="muted small" style={{ margin: '2px 0 0' }}>
                  Live guest responses, headcounts, selected functions, and blessings in one place.
                </p>
              </div>
              {allRsvps.length > 0 && (
                <button type="button" className="btn small" onClick={exportRsvpsCsv}>
                  ⬇ Export RSVPs (.csv)
                </button>
              )}
            </div>

            <div className="stats" style={{ marginBottom: 16 }}>
              <div className="stat">
                <b>{p.stats.yes}</b>
                <span>Attending ({p.stats.yesPeople} people)</span>
              </div>
              <div className="stat">
                <b>{p.stats.maybe}</b>
                <span>Maybe</span>
              </div>
              <div className="stat">
                <b>{p.stats.no}</b>
                <span>Not Coming</span>
              </div>
              <div className="stat">
                <b>{p.stats.views}</b>
                <span>Total Invite Opens</span>
              </div>
            </div>

            {allRsvps.length === 0 ? (
              <p className="muted small" style={{ margin: 0 }}>
                No RSVP responses yet. As soon as guests confirm on your invitation link, their attendance, headcount, and blessings will appear here automatically.
              </p>
            ) : (
              <>
                <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                  {(
                    [
                      ['all', `All (${allRsvps.length})`],
                      ['yes', `Attending (${p.stats.yes})`],
                      ['maybe', `Maybe (${p.stats.maybe})`],
                      ['no', `Not Coming (${p.stats.no})`],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className={`btn small ${rsvpFilter === val ? 'primary' : ''}`}
                      onClick={() => setRsvpFilter(val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Guest</th>
                        <th>Status</th>
                        <th>Functions</th>
                        <th>Blessings / Note</th>
                        <th>Replied</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRsvps.map((g) => (
                        <tr key={g.id}>
                          <td><strong>{g.name}</strong></td>
                          <td>{replyPill(g.reply, g.people)}</td>
                          <td className="small">
                            {g.rsvpEvents && g.rsvpEvents.length > 0 ? g.rsvpEvents.join(', ') : <span className="muted">All</span>}
                          </td>
                          <td className="small">{g.note || <span className="muted">—</span>}</td>
                          <td className="small muted">{fmtWhen(g.respondedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
          ) : (
            <div className="panel" style={{ borderColor: 'rgba(110, 24, 52, 0.25)', background: '#fffcf7' }}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <h3 style={{ margin: '0 0 4px' }}>RSVP &amp; Attendance Dashboard</h3>
                  <p className="muted small" style={{ margin: 0 }}>
                    Sign in to your host account to view guest RSVPs, headcounts, blessings, and export attendee lists.
                  </p>
                </div>
                <Link
                  href={`/login?next=${encodeURIComponent(`/manage/${p.manageKey}`)}`}
                  className="btn primary small"
                >
                  Sign In to View RSVPs →
                </Link>
              </div>
            </div>
          )}

          {/* 4. Optional Remaining Add-Ons (Buy Anytime After Publishing) */}
          {p.pricingEnabled && hasUnpurchasedAddons && (
            <div className="panel" style={{ borderColor: 'rgba(184, 137, 58, 0.4)', background: '#fffcf6' }}>
              <h3 style={{ marginTop: 0 }}>Optional Add-Ons</h3>
              <p className="muted small" style={{ margin: '0 0 12px' }}>
                Add extra features anytime — you only pay for the add-ons you select.
              </p>
              {renderAddonList(true)}
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <strong>Add-On Total: ₹{dueRupees}</strong>
                <button
                  type="button"
                  className="btn primary small"
                  disabled={busy || dueRupees <= 0 || p.payMode === 'off'}
                  onClick={paySelected}
                >
                  {busy ? 'Opening checkout…' : `Unlock Selected Add-Ons (₹${dueRupees})`}
                </button>
              </div>
            </div>
          )}

          {/* 5. Guest-List & Personal Links Manager (if unlocked) */}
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
        </>
      )}

      {/* Delete Invitation / Draft */}
      <div className="panel">
        <h3>{p.isPaid ? 'Delete this invitation' : 'Delete this draft'}</h3>
        <p className="muted small" style={{ marginTop: 0 }}>
          Removes the invitation, guest list, replies, and uploaded photos permanently. This cannot be undone.
        </p>
        {!confirmDelete ? (
          <button className="btn danger small" onClick={() => setConfirmDelete(true)}>
            {p.isPaid ? 'Delete invitation' : 'Delete draft'}
          </button>
        ) : (
          <div className="row">
            <button className="btn danger small" disabled={busy} onClick={remove}>Yes, delete everything</button>
            <button className="btn small" onClick={() => setConfirmDelete(false)}>Keep it</button>
          </div>
        )}
      </div>
    </div>
  );
}
