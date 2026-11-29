'use client';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PLANS, PLAN_ORDER, planPrice, upgradePrice } from '@/lib/plans';
import type { Occasion, PlanId } from '@/lib/types';

export type GuestLine = { id: string; name: string; relationship: string | null; phone: string | null; code: string; opens: number; lastOpen: string | null; reply: string | null; people: number | null; note: string | null };
export type OtherReply = { id: string; name: string; reply: string; people: number; note: string | null };
type Stats = { guests: number; openedGuests: number; views: number; yes: number; yesPeople: number; no: number; maybe: number };

type Props = {
  manageKey: string; isNew: boolean; slug: string; plan: PlanId; pricingEnabled: boolean; occasion: Occasion; title: string; eventName: string;
  inviteUrl: string; qr: string; guests: GuestLine[]; others: OtherReply[]; stats: Stats; payMode: 'mock' | 'razorpay' | 'off'; adNode: ReactNode;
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
  const [msgTpl, setMsgTpl] = useState(`Dear {name}, we would be honoured to have you with us for ${p.eventName}. Please open your invitation here: {link}`);
  const [copied, setCopied] = useState('');
  const [bulk, setBulk] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [canPick, setCanPick] = useState(false);

  useEffect(() => {
    try { const s = localStorage.getItem('wa-message'); if (s) setMsgTpl(s); } catch { /* storage blocked */ }
    setCanPick(typeof navigator !== 'undefined' && 'contacts' in navigator && 'ContactsManager' in window);
  }, []);
  const saveTpl = (v: string) => { setMsgTpl(v); try { localStorage.setItem('wa-message', v); } catch { /* ignore */ } };

  const guestLink = (g: GuestLine) => (plan.personalLinks ? `${p.inviteUrl}?g=${g.code}` : p.inviteUrl);
  const waHref = (g: GuestLine) => {
    const text = msgTpl.replaceAll('{name}', g.name).replaceAll('{link}', guestLink(g));
    return `https://wa.me/${g.phone ?? ''}?text=${encodeURIComponent(text)}`;
  };

  const flash = async (k: string, text: string) => { if (await copy(text)) { setCopied(k); setTimeout(() => setCopied(''), 1500); } };

  async function post(url: string, body: unknown, method = 'POST') {
    const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'Something went wrong.');
    return d;
  }

  function parseBulk(text: string) {
    return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
      const parts = line.split(/[,;\t]/).map((s) => s.trim());
      const phone = parts.find((x, i) => i > 0 && /^[+\d][\d\s-]{8,}$/.test(x)) ?? (/^[+\d][\d\s-]{8,}$/.test(parts[0]) ? parts[0] : '');
      const name = parts[0] === phone ? '' : parts[0];
      const rel = parts.find((x, i) => i > 0 && x !== phone) ?? '';
      return { name, relationship: rel, phone };
    }).filter((g) => g.name);
  }

  async function addGuests(list: { name: string; relationship?: string; phone?: string }[]) {
    setErr(''); setOk(''); setBusy(true);
    try {
      const d = await post('/api/guests', { key: p.manageKey, consent, guests: list });
      setOk(`${d.added} guest${d.added === 1 ? '' : 's'} added.`); setBulk(''); refresh();
    } catch (e) { setErr(e instanceof Error ? e.message : 'Could not add guests.'); }
    setBusy(false);
  }

  async function pickContacts() {
    try {
      const nav = navigator as unknown as { contacts: { select: (props: string[], opts: { multiple: boolean }) => Promise<{ name?: string[]; tel?: string[] }[]> } };
      const picked = await nav.contacts.select(['name', 'tel'], { multiple: true });
      const list = picked.filter((c) => c.name?.[0]).map((c) => ({ name: c.name![0], phone: c.tel?.[0] ?? '' }));
      if (list.length) await addGuests(list);
    } catch { /* cancelled */ }
  }

  async function loadCsv(file: File | undefined) {
    if (!file) return;
    setBulk(await file.text());
  }

  async function removeGuest(id: string) {
    try { await post('/api/guests', { key: p.manageKey, guestId: id }, 'DELETE'); refresh(); } catch (e) { setErr(e instanceof Error ? e.message : 'Could not remove.'); }
  }

  async function pay(target: PlanId) {
    setErr(''); setOk(''); setBusy(true);
    try {
      const o = await post('/api/pay/order', { key: p.manageKey, plan: target });
      if (o.mode === 'mock') {
        await post('/api/pay/mock', { paymentId: o.paymentId });
        setOk(`Test mode: ${PLANS[target].name} plan unlocked without payment.`); refresh();
      } else {
        await new Promise<void>((resolve, reject) => {
          if ((window as any).Razorpay) return resolve();
          const s = document.createElement('script');
          s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = () => resolve(); s.onerror = () => reject(new Error('Could not load the payment window.'));
          document.body.appendChild(s);
        });
        const rz = new (window as any).Razorpay({
          key: o.keyId, order_id: o.orderId, amount: o.amount, currency: 'INR', name: 'Invitation plan', description: o.label,
          handler: async (res: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
            try {
              await post('/api/pay/verify', { orderId: res.razorpay_order_id, paymentId: res.razorpay_payment_id, signature: res.razorpay_signature });
              setOk('Payment received. Your plan is unlocked.'); refresh();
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

  const notOpened = useMemo(() => p.guests.filter((g) => g.opens === 0), [p.guests]);
  const manageUrl = typeof window !== 'undefined' ? window.location.origin + `/manage/${p.manageKey}` : `/manage/${p.manageKey}`;
  const shareText = `You are invited: ${p.inviteUrl}`;
  const upgrades = p.pricingEnabled ? PLAN_ORDER.filter((id) => PLAN_ORDER.indexOf(id) > PLAN_ORDER.indexOf(p.plan)) : [];

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div><div className="eyebrow">Manage invitation</div><h1 style={{ marginBottom: 0 }}>{p.title}</h1></div>
        {p.pricingEnabled && <span className="pill">{plan.name} plan</span>}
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
            </div>
            <p className="muted small" style={{ marginBottom: 0 }}>The link shows a large card in WhatsApp with the cover of your invitation.</p>
          </div>
        </div>
        <div className="linkbox" style={{ marginTop: 14 }}><span style={{ flex: 1 }}><b>Your private management link:</b> {manageUrl}</span><button className="btn small" onClick={() => flash('mng', manageUrl)}>{copied === 'mng' ? 'Copied' : 'Copy'}</button></div>
      </div>

      {upgrades.length > 0 && (
        <div className="panel">
          <h3>{p.plan === 'free' ? 'Unlock more' : 'Upgrade'}</h3>
          {p.payMode === 'mock' && <div className="notice" style={{ marginBottom: 12 }}>Test mode. Buttons unlock plans without taking money.</div>}
          {p.payMode === 'off' && <div className="notice" style={{ marginBottom: 12 }}>Payments are not switched on yet.</div>}
          <div className="plans" style={{ marginTop: 0 }}>
            {upgrades.map((id) => (
              <div className="plan" key={id}>
                <b>{PLANS[id].name}</b>
                <div className="price">₹{upgradePrice(p.plan, id, p.occasion)}{p.plan !== 'free' && <small> (of ₹{planPrice(id, p.occasion)})</small>}</div>
                <span className="muted small">{PLANS[id].blurb}</span>
                <button className="btn primary small" disabled={busy || p.payMode === 'off'} onClick={() => pay(id)}>Pay by UPI</button>
              </div>
            ))}
          </div>
          {p.adNode}
        </div>
      )}

      <div className="panel">
        <h3>Replies</h3>
        {!plan.rsvp ? (
          <p className="muted" style={{ margin: 0 }}>RSVP is part of the Basic plan and above.</p>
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

      <div className="panel">
        <h3>Guest list</h3>
        {plan.maxGuests === 0 ? (
          <p className="muted" style={{ margin: 0 }}>Upgrade to Basic or above to add a guest list and send from WhatsApp with one tap per guest.</p>
        ) : (
          <>
            <p className="muted small" style={{ marginTop: 0 }}>{p.guests.length} of {plan.maxGuests} guests. {plan.personalLinks ? 'Each guest gets a personal link that greets them by name.' : 'Upgrade to Personal to give each guest a personal link and see who opened it.'}</p>
            {plan.personalLinks && notOpened.length > 0 && p.guests.length > 0 && (
              <div className="notice" style={{ marginBottom: 12 }}>
                <b>Not opened yet, so a call may help:</b> {notOpened.map((g) => g.name).join(', ')}
              </div>
            )}
            {p.guests.length > 0 && (
              <>
                <div className="field" style={{ marginTop: 0 }}>
                  <label htmlFor="tpl">Your WhatsApp message <span className="hint">(use {'{name}'} and {'{link}'})</span></label>
                  <textarea id="tpl" value={msgTpl} onChange={(e) => saveTpl(e.target.value)} />
                </div>
                <div className="table-wrap"><table>
                  <thead><tr><th>Guest</th><th>Phone</th>{plan.personalLinks && <th>Opened</th>}<th>Reply</th><th>Send</th></tr></thead>
                  <tbody>
                    {p.guests.map((g) => (
                      <tr key={g.id}>
                        <td>{g.name}{g.relationship && <div className="muted small">{g.relationship}</div>}</td>
                        <td>{g.phone ? `+${g.phone}` : <span className="muted">none</span>}</td>
                        {plan.personalLinks && <td>{g.opens > 0 ? <span className="pill ok">{g.opens}×</span> : <span className="pill warn">Not yet</span>}</td>}
                        <td>{replyPill(g.reply)}{g.people ? <span className="muted small"> ({g.people})</span> : null}{g.note && <div className="muted small">{g.note}</div>}</td>
                        <td>
                          <div className="row" style={{ gap: 6 }}>
                            <a className="btn wa small" href={waHref(g)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
                            <button className="btn small" onClick={() => flash(g.id, guestLink(g))}>{copied === g.id ? 'Copied' : 'Link'}</button>
                            <button className="btn small danger" aria-label={`Remove ${g.name}`} onClick={() => removeGuest(g.id)}>×</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
              </>
            )}

            <div className="field">
              <label htmlFor="bulk">Add guests <span className="hint">(one per line: name, relationship, phone. Write the name as you would say it, for example Ramesh Mama)</span></label>
              <textarea id="bulk" value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={'Ramesh Mama, Uncle, 98450 12345\nSunita Aunty, Neighbour, 98860 54321'} />
            </div>
            <div className="field" style={{ marginTop: 8 }}>
              <label className="row" style={{ gap: 8, fontWeight: 400 }}>
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <span>I have permission to contact these people about this invitation.</span>
              </label>
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn primary small" disabled={busy || !bulk.trim()} onClick={() => addGuests(parseBulk(bulk))}>Add guests</button>
              <label className="btn small" htmlFor="csv" style={{ cursor: 'pointer' }}>Load a CSV file</label>
              <input id="csv" type="file" accept=".csv,text/csv,text/plain" style={{ display: 'none' }} onChange={(e) => loadCsv(e.target.files?.[0])} />
              {canPick && <button className="btn small" disabled={busy || !consent} onClick={pickContacts}>Pick from contacts</button>}
            </div>
            <p className="muted small">Using Excel? Save the sheet as CSV (File, Save as) and load it here.</p>
          </>
        )}
      </div>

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
