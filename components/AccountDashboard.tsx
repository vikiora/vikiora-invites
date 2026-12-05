'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { ReceivedInvitationItem } from '@/lib/received-invites';

export type AccountInvitationSummary = {
  id: string;
  slug: string;
  manageKey: string;
  title: string;
  occasion: string;
  template: string;
  plan: string;
  isExpired: boolean;
  eventAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  viewCount: number;
  guestCount: number;
  openedCount: number;
  rsvpCount: number;
};

export type AccountContact = {
  id: string;
  guestName: string;
  whatsappNumber: string;
  defaultGroup: string;
  defaultNote: string;
  createdOn: string;
};

type Props = {
  user: {
    displayName: string;
    email: string | null;
    mobile: string | null;
    authProvider: string;
  };
  siteUrl: string;
  pricingEnabled: boolean;
  invitations: AccountInvitationSummary[];
  receivedInvitations: ReceivedInvitationItem[];
  initialContacts: AccountContact[];
};

function fmtDate(iso: string | null): string {
  if (!iso) return 'Date not set';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Date not set';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function fmtCountdown(days: number): string {
  if (days <= 0) return 'Happening Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

function rsvpBadge(status: string | null, headcount: number | null): { label: string; bg: string; color: string } {
  if (status === 'yes') {
    return {
      label: headcount ? `Attending (${headcount})` : 'Attending',
      bg: '#e5f5ec',
      color: '#1b6b43',
    };
  }
  if (status === 'maybe') {
    return { label: 'Maybe', bg: '#fef3d9', color: '#8a5a00' };
  }
  if (status === 'no') {
    return { label: 'Declined', bg: '#f5e4e6', color: '#7d1f3d' };
  }
  return { label: 'RSVP Pending', bg: '#f1ede6', color: '#5c5247' };
}

function mapsHref(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export default function AccountDashboard({
  user,
  siteUrl,
  pricingEnabled,
  invitations,
  receivedInvitations,
  initialContacts,
}: Props) {
  const router = useRouter();
  const hasTodayReceived = receivedInvitations.some((r) => r.isToday);
  const defaultTab: 'received' | 'invitations' | 'contacts' =
    hasTodayReceived || (receivedInvitations.length > 0 && invitations.length === 0)
      ? 'received'
      : invitations.length > 0
        ? 'invitations'
        : 'received';

  const [tab, setTab] = useState<'received' | 'invitations' | 'contacts'>(defaultTab);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Mobile number linking state (for Gmail/Email users)
  const [linkedMobile, setLinkedMobile] = useState<string | null>(user.mobile);
  const [mobileInput, setMobileInput] = useState(user.mobile || '');
  const [mobileBusy, setMobileBusy] = useState(false);
  const [mobileErr, setMobileErr] = useState('');
  const [mobileOk, setMobileOk] = useState('');

  // Saved Guest Book state
  const [contacts, setContacts] = useState<AccountContact[]>(initialContacts);
  const [search, setSearch] = useState('');
  const [guestName, setGuestName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [defaultGroup, setDefaultGroup] = useState('');
  const [defaultNote, setDefaultNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const [okMsg, setOkMsg] = useState('');

  const todayCount = receivedInvitations.filter((r) => r.isToday).length;
  const activeHostedCount = invitations.filter((i) => !i.isExpired).length;

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        c.guestName.toLowerCase().includes(q) ||
        c.whatsappNumber.toLowerCase().includes(q) ||
        c.defaultGroup.toLowerCase().includes(q),
    );
  }, [contacts, search]);

  async function saveMobile(e: React.FormEvent) {
    e.preventDefault();
    setMobileErr('');
    setMobileOk('');
    setMobileBusy(true);
    try {
      const res = await fetch('/api/auth/mobile', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ mobile: mobileInput }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Could not link mobile number.');
      setLinkedMobile(d.mobile);
      setMobileInput(d.mobile);
      setMobileOk('Mobile number linked! Checking invitations sent to your number…');
      router.refresh();
    } catch (err) {
      setMobileErr(err instanceof Error ? err.message : 'Could not link mobile number.');
    } finally {
      setMobileBusy(false);
    }
  }

  async function copyInviteLink(inv: AccountInvitationSummary) {
    const url = `${siteUrl.replace(/\/$/, '')}/i/${inv.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(inv.id);
      setTimeout(() => setCopiedId((prev) => (prev === inv.id ? null : prev)), 2000);
    } catch {
      /* ignore */
    }
  }

  async function addContact(e: React.FormEvent) {
    e.preventDefault();
    setErrMsg('');
    setOkMsg('');
    setBusy(true);
    try {
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ guestName, whatsappNumber, defaultGroup, defaultNote }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Could not save contact.');
      const saved: AccountContact = d.contact;
      setContacts((prev) => {
        const rest = prev.filter((c) => c.id !== saved.id && c.whatsappNumber !== saved.whatsappNumber);
        return [saved, ...rest].sort((a, b) => a.guestName.localeCompare(b.guestName));
      });
      setGuestName('');
      setWhatsappNumber('');
      setDefaultGroup('');
      setDefaultNote('');
      setOkMsg(`Saved ${saved.guestName} to your Guest Book.`);
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : 'Could not save contact.');
    } finally {
      setBusy(false);
    }
  }

  async function removeContact(id: string) {
    setErrMsg('');
    setOkMsg('');
    try {
      const res = await fetch(`/api/contacts?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Could not remove contact.');
      setContacts((prev) => prev.filter((c) => c.id !== id));
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : 'Could not remove contact.');
    }
  }

  return (
    <div style={{ padding: '18px 0 42px' }}>
      <div
        className="panel"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
          flexWrap: 'wrap',
          marginBottom: 18,
        }}
      >
        <div>
          <div className="eyebrow">Organizer &amp; Invitee Hub</div>
          <h1 style={{ margin: '4px 0 4px', fontSize: 30 }}>Welcome, {user.displayName}</h1>
          <p className="muted small" style={{ margin: 0 }}>
            {[user.email, linkedMobile].filter(Boolean).join(' · ')}
            {user.authProvider ? ` · Signed in via ${user.authProvider}` : ''}
          </p>
        </div>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <Link href="/videos" className="btn">
            + Create Video Invite
          </Link>
          <Link href="/create" className="btn primary">
            + Create HTML Invitation
          </Link>
        </div>
      </div>

      <div className="stats" style={{ marginBottom: 20 }}>
        <div className="stat">
          <b>{todayCount}</b>
          <span>Happening Today</span>
        </div>
        <div className="stat">
          <b>{receivedInvitations.length}</b>
          <span>Received Invitations</span>
        </div>
        <div className="stat">
          <b>{activeHostedCount}</b>
          <span>My Active Hosted Events</span>
        </div>
        <div className="stat">
          <b>{contacts.length}</b>
          <span>Saved Guest Contacts</span>
        </div>
      </div>

      <div className="pm-tabs" role="tablist" style={{ marginBottom: 18 }}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'received'}
          className={`pm-tab ${tab === 'received' ? 'active' : ''}`}
          onClick={() => setTab('received')}
        >
          Received Invitations ({receivedInvitations.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'invitations'}
          className={`pm-tab ${tab === 'invitations' ? 'active' : ''}`}
          onClick={() => setTab('invitations')}
        >
          My Sent Invitations ({invitations.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'contacts'}
          className={`pm-tab ${tab === 'contacts' ? 'active' : ''}`}
          onClick={() => setTab('contacts')}
        >
          Saved Guest Book ({contacts.length})
        </button>
      </div>

      {tab === 'received' ? (
        <div style={{ display: 'grid', gap: 16 }}>
          {!linkedMobile && (
            <div className="panel" style={{ borderColor: 'rgba(184, 137, 58, 0.45)', background: '#fffaf1' }}>
              <div className="eyebrow" style={{ marginBottom: 4 }}>Connect Your WhatsApp Number</div>
              <h2 style={{ margin: '0 0 6px', fontSize: 20 }}>See every invitation sent to your mobile number</h2>
              <p className="muted small" style={{ margin: '0 0 14px', maxWidth: '62ch' }}>
                Organizers send personal invites to your WhatsApp number. Link your mobile number once and all your upcoming weddings, Haldi, Mehendi, birthdays, and receptions will appear here automatically in chronological order.
              </p>
              {mobileErr && (
                <div className="notice bad" role="alert" style={{ marginBottom: 12 }}>{mobileErr}</div>
              )}
              {mobileOk && (
                <div className="notice" role="status" style={{ marginBottom: 12 }}>{mobileOk}</div>
              )}
              <form onSubmit={saveMobile} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  type="tel"
                  placeholder="+91 9876543210"
                  required
                  value={mobileInput}
                  onChange={(e) => setMobileInput(e.target.value)}
                  style={{ maxWidth: 260 }}
                />
                <button type="submit" className="btn primary" disabled={mobileBusy}>
                  {mobileBusy ? 'Linking…' : 'Link Mobile Number'}
                </button>
              </form>
            </div>
          )}

          {receivedInvitations.length === 0 ? (
            <div className="panel" style={{ textAlign: 'center', padding: '38px 24px' }}>
              <h2 style={{ margin: '0 0 8px' }}>No active received invitations</h2>
              <p className="muted" style={{ maxWidth: '50ch', margin: '0 auto 14px' }}>
                {linkedMobile
                  ? `When someone invites ${linkedMobile} on Vikiora, their upcoming functions will appear here automatically — sorted with today's function first, and cleared once the final program ends.`
                  : 'Link your mobile number above to automatically load invitations sent to your WhatsApp number.'}
              </p>
              <div className="row" style={{ justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                <Link href="/create" className="btn primary">
                  Create Your Own Invitation
                </Link>
                <Link href="/templates" className="btn">
                  Explore Templates
                </Link>
              </div>
            </div>
          ) : (
            <>
              <p className="muted small" style={{ margin: '0 0 2px' }}>
                Ordered by <strong>soonest upcoming function</strong> (Today&apos;s function first). Invitations automatically clear once the final program concludes.
              </p>
              {receivedInvitations.map((item) => {
                const badge = rsvpBadge(item.replyStatus, item.headcount);
                const inviteHref = item.inviteCode
                  ? `/i/${item.slug}?g=${encodeURIComponent(item.inviteCode)}`
                  : `/i/${item.slug}`;
                const nextFn = item.nextFunction;
                const mapTarget = nextFn.where || item.mapQuery || item.venueName;

                return (
                  <div
                    key={item.invitationId}
                    className="panel"
                    style={{
                      borderColor: item.isToday ? 'rgba(125, 31, 61, 0.45)' : undefined,
                      background: item.isToday ? 'linear-gradient(135deg, #fff9f5 0%, #fffdf9 100%)' : undefined,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 16,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ minWidth: 250, flex: '1 1 360px' }}>
                        <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
                          <span
                            className="ep-active-pill"
                            style={
                              item.isToday
                                ? { background: '#7d1f3d', color: '#fff', fontWeight: 700 }
                                : { background: '#f5efe2', color: '#6b4d16' }
                            }
                          >
                            {item.isToday ? '● Happening Today' : fmtCountdown(item.daysUntilNext)}
                          </span>
                          <span
                            className="ep-active-pill"
                            style={{ background: badge.bg, color: badge.color }}
                          >
                            {badge.label}
                          </span>
                          <span className="muted small" style={{ textTransform: 'capitalize' }}>
                            {item.occasion}
                          </span>
                        </div>

                        <h2 style={{ margin: '0 0 6px', fontSize: 22 }}>{item.title}</h2>

                        <div style={{ fontSize: 15, marginBottom: 8 }}>
                          <strong>Next up: {nextFn.name}</strong>
                          <span className="muted"> · {nextFn.when}</span>
                          {nextFn.where && <span className="muted"> · {nextFn.where}</span>}
                        </div>

                        {item.functions.length > 1 && (
                          <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                            {item.functions.map((fn, idx) => (
                              <span
                                key={`${fn.name}-${idx}`}
                                className="pill"
                                style={{
                                  fontSize: 12,
                                  opacity: fn.status === 'past' ? 0.52 : 1,
                                  textDecoration: fn.status === 'past' ? 'line-through' : 'none',
                                  background:
                                    fn.status === 'today'
                                      ? '#fce8ee'
                                      : fn.status === 'upcoming'
                                        ? '#f8f3ea'
                                        : '#f1efec',
                                  color: fn.status === 'today' ? '#7d1f3d' : '#3a322c',
                                  borderColor: fn.status === 'today' ? 'rgba(125,31,61,0.35)' : undefined,
                                }}
                              >
                                {fn.status === 'today' ? '● ' : fn.status === 'past' ? '✓ ' : ''}
                                {fn.name} · {fn.when}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                        <Link href={inviteHref} className="btn primary small" target="_blank">
                          Open Invite →
                        </Link>
                        {mapTarget && (
                          <a
                            href={mapsHref(mapTarget)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn small"
                          >
                            Directions
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      ) : tab === 'invitations' ? (
        invitations.length === 0 ? (
          <div className="panel" style={{ textAlign: 'center', padding: '40px 24px' }}>
            <h2 style={{ margin: '0 0 8px' }}>No sent invitations yet</h2>
            <p className="muted" style={{ maxWidth: '46ch', margin: '0 auto 18px' }}>
              Create your first animated HTML or video invitation to customize event details, manage your guest list, and track RSVPs in one place.
            </p>
            <div className="row" style={{ justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
              <Link href="/create" className="btn primary">
                Create HTML Invitation
              </Link>
              <Link href="/videos" className="btn">
                Create Video Invite
              </Link>
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 14 }}>
            {invitations.map((inv) => {
              const isUnpaidDraft = pricingEnabled && inv.plan === 'free';
              return (
              <div
                key={inv.id}
                className="panel"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 16,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ minWidth: 240, flex: '1 1 320px' }}>
                  <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
                    <span
                      className="ep-active-pill"
                      style={
                        inv.isExpired
                          ? { background: '#f5e4e6', color: '#7d1f3d' }
                          : isUnpaidDraft
                            ? { background: '#fef3d9', color: '#8a5a00' }
                            : undefined
                      }
                    >
                      {inv.isExpired ? 'Expired' : isUnpaidDraft ? 'Unpaid Draft' : 'Active'}
                    </span>
                    <span className="muted small" style={{ textTransform: 'capitalize' }}>
                      {inv.occasion} · {isUnpaidDraft ? 'Payment pending' : `${inv.plan} plan`}
                    </span>
                    <span className="muted small">· Event: {fmtDate(inv.eventAt)}</span>
                  </div>
                  <h2 style={{ margin: '0 0 6px', fontSize: 22 }}>{inv.title}</h2>
                  <div className="muted small">
                    {isUnpaidDraft
                      ? 'Complete payment to unlock your live WhatsApp link & RSVP tracking.'
                      : `${inv.viewCount} views · ${inv.guestCount} guests · ${inv.openedCount} opened · ${inv.rsvpCount} RSVPs`}
                  </div>
                </div>

                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <Link href={`/manage/${inv.manageKey}`} className="btn primary small">
                    {isUnpaidDraft ? 'Pay & Publish →' : 'Manage'}
                  </Link>
                  {!inv.isExpired && (
                    <Link href={`/manage/${inv.manageKey}/photos`} className="btn small">
                      Photos
                    </Link>
                  )}
                  {!isUnpaidDraft && (
                    <>
                      <Link href={`/i/${inv.slug}`} className="btn small" target="_blank">
                        View Live
                      </Link>
                      <button
                        type="button"
                        className="btn small"
                        onClick={() => copyInviteLink(inv)}
                      >
                        {copiedId === inv.id ? 'Copied!' : 'Copy Link'}
                      </button>
                    </>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        )
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="panel">
            <h2 style={{ margin: '0 0 6px', fontSize: 20 }}>Add to Saved Guest Book</h2>
            <p className="muted small" style={{ margin: '0 0 14px' }}>
              Save your family, relatives, and friends once to reuse them across weddings, engagements, birthdays, and anniversaries.
            </p>
            {errMsg && (
              <div className="notice bad" role="alert" style={{ marginBottom: 12 }}>
                {errMsg}
              </div>
            )}
            {okMsg && (
              <div className="notice" role="status" style={{ marginBottom: 12 }}>
                {okMsg}
              </div>
            )}
            <form onSubmit={addContact} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, alignItems: 'end' }}>
              <div className="field" style={{ margin: 0 }}>
                <label htmlFor="cb-name">Guest Name</label>
                <input
                  id="cb-name"
                  type="text"
                  placeholder="e.g. Rajesh Uncle"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label htmlFor="cb-phone">WhatsApp Number</label>
                <input
                  id="cb-phone"
                  type="tel"
                  placeholder="+91 9876543210"
                  required
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label htmlFor="cb-group">Group (optional)</label>
                <input
                  id="cb-group"
                  type="text"
                  placeholder="Family / Friends / Office"
                  value={defaultGroup}
                  onChange={(e) => setDefaultGroup(e.target.value)}
                />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label htmlFor="cb-note">Note (optional)</label>
                <input
                  id="cb-note"
                  type="text"
                  placeholder="With family"
                  value={defaultNote}
                  onChange={(e) => setDefaultNote(e.target.value)}
                />
              </div>
              <div>
                <button type="submit" className="btn primary" disabled={busy} style={{ width: '100%' }}>
                  {busy ? 'Saving…' : '+ Save Contact'}
                </button>
              </div>
            </form>
          </div>

          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>Your Saved Contacts ({filteredContacts.length})</h2>
              <input
                type="search"
                placeholder="Search name, phone, or group…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ maxWidth: 260 }}
              />
            </div>

            {filteredContacts.length === 0 ? (
              <p className="muted small" style={{ margin: '10px 0 0' }}>
                {contacts.length === 0
                  ? 'No saved contacts yet. Add your first contact above.'
                  : 'No contacts match your search.'}
              </p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>WhatsApp</th>
                      <th>Group</th>
                      <th>Note</th>
                      <th style={{ width: 90 }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredContacts.map((c) => (
                      <tr key={c.id}>
                        <td><strong>{c.guestName}</strong></td>
                        <td>{c.whatsappNumber}</td>
                        <td>{c.defaultGroup || <span className="muted">—</span>}</td>
                        <td>{c.defaultNote || <span className="muted">—</span>}</td>
                        <td>
                          <button
                            type="button"
                            className="btn small"
                            onClick={() => removeContact(c.id)}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
