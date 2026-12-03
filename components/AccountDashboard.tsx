'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';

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
  invitations: AccountInvitationSummary[];
  initialContacts: AccountContact[];
};

function fmtDate(iso: string | null): string {
  if (!iso) return 'Date not set';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Date not set';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function AccountDashboard({ user, siteUrl, invitations, initialContacts }: Props) {
  const [tab, setTab] = useState<'invitations' | 'contacts'>('invitations');
  const [copiedId, setCopiedId] = useState<string | null>(null);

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

  const activeCount = invitations.filter((i) => !i.isExpired).length;
  const totalViews = invitations.reduce((sum, i) => sum + i.viewCount, 0);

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
          <div className="eyebrow">Host Account</div>
          <h1 style={{ margin: '4px 0 4px', fontSize: 30 }}>Welcome, {user.displayName}</h1>
          <p className="muted small" style={{ margin: 0 }}>
            {[user.email, user.mobile].filter(Boolean).join(' · ')}
            {user.authProvider ? ` · Signed in via ${user.authProvider}` : ''}
          </p>
        </div>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <Link href="/templates" className="btn">
            Browse Templates
          </Link>
          <Link href="/create" className="btn primary">
            + Create New Invitation
          </Link>
        </div>
      </div>

      <div className="stats" style={{ marginBottom: 20 }}>
        <div className="stat">
          <b>{invitations.length}</b>
          <span>Total Invitations</span>
        </div>
        <div className="stat">
          <b>{activeCount}</b>
          <span>Active Events</span>
        </div>
        <div className="stat">
          <b>{totalViews}</b>
          <span>Total Opens / Views</span>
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
          aria-selected={tab === 'invitations'}
          className={`pm-tab ${tab === 'invitations' ? 'active' : ''}`}
          onClick={() => setTab('invitations')}
        >
          My Invitations ({invitations.length})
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

      {tab === 'invitations' ? (
        invitations.length === 0 ? (
          <div className="panel" style={{ textAlign: 'center', padding: '40px 24px' }}>
            <h2 style={{ margin: '0 0 8px' }}>No invitations yet</h2>
            <p className="muted" style={{ maxWidth: '46ch', margin: '0 auto 18px' }}>
              Create your first digital invitation to customize your event details, upload photos, and track guest RSVPs in one place.
            </p>
            <Link href="/create" className="btn primary">
              Create Your First Invitation
            </Link>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 14 }}>
            {invitations.map((inv) => (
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
                    <span className="ep-active-pill" style={inv.isExpired ? { background: '#f5e4e6', color: '#7d1f3d' } : undefined}>
                      {inv.isExpired ? 'Expired' : 'Active'}
                    </span>
                    <span className="muted small" style={{ textTransform: 'capitalize' }}>
                      {inv.occasion} · {inv.plan} plan
                    </span>
                    <span className="muted small">· Event: {fmtDate(inv.eventAt)}</span>
                  </div>
                  <h2 style={{ margin: '0 0 6px', fontSize: 22 }}>{inv.title}</h2>
                  <div className="muted small">
                    {inv.viewCount} views · {inv.guestCount} guests · {inv.openedCount} opened · {inv.rsvpCount} RSVPs
                  </div>
                </div>

                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <Link href={`/manage/${inv.manageKey}`} className="btn primary small">
                    Manage
                  </Link>
                  {!inv.isExpired && (
                    <Link href={`/manage/${inv.manageKey}/photos`} className="btn small">
                      Photos
                    </Link>
                  )}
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
                </div>
              </div>
            ))}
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
