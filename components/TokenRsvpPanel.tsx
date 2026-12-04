'use client';

import { useState } from 'react';

type ReplyStatus = 'attending' | 'not_attending' | 'maybe';

type Props = {
  token: string;
  guestName: string;
  maxHeadcount: number;
  events: string[];
  deadlinePassed: boolean;
  initialResponse: {
    status: ReplyStatus;
    headcount: number;
    events: string[];
    note: string;
    respondedAt: string | null;
  } | null;
};

const STATUS_LABELS: Record<ReplyStatus, string> = {
  attending: 'Attending',
  not_attending: 'Not attending',
  maybe: 'Maybe',
};

export default function TokenRsvpPanel({
  token,
  guestName,
  maxHeadcount,
  events,
  deadlinePassed,
  initialResponse,
}: Props) {
  const [status, setStatus] = useState<ReplyStatus>(initialResponse?.status ?? 'attending');
  const [headcount, setHeadcount] = useState<number>(initialResponse?.headcount ?? 1);
  const [selectedEvents, setSelectedEvents] = useState<string[]>(
    initialResponse?.events?.length ? initialResponse.events : events,
  );
  const [note, setNote] = useState(initialResponse?.note ?? '');
  const [saved, setSaved] = useState(initialResponse);
  const [editing, setEditing] = useState(!initialResponse);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  // "Not {guestName}? Tap here" — forwarded recipient self-added RSVP
  const [selfMode, setSelfMode] = useState(false);
  const [selfName, setSelfName] = useState('');
  const [selfPhone, setSelfPhone] = useState('');
  const [selfStatus, setSelfStatus] = useState<ReplyStatus>('attending');
  const [selfHeadcount, setSelfHeadcount] = useState(1);
  const [selfEvents, setSelfEvents] = useState<string[]>(events);
  const [selfNote, setSelfNote] = useState('');
  const [selfDone, setSelfDone] = useState(false);

  function toggleEvent(list: string[], setter: (v: string[]) => void, ev: string) {
    if (list.includes(ev)) setter(list.filter((x) => x !== ev));
    else setter([...list, ev]);
  }

  async function submitOwnRsvp(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const res = await fetch(`/r/${encodeURIComponent(token)}/rsvp`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          status,
          headcount: status === 'not_attending' ? 0 : headcount,
          events: events.length > 1 ? selectedEvents : [],
          note,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Could not save your RSVP.');
      setSaved({
        status,
        headcount: status === 'not_attending' ? 0 : headcount,
        events: events.length > 1 ? selectedEvents : [],
        note,
        respondedAt: new Date().toISOString(),
      });
      setEditing(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not save your RSVP.');
    } finally {
      setBusy(false);
    }
  }

  async function submitSelfAdded(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const res = await fetch(`/r/${encodeURIComponent(token)}/rsvp`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          selfAdded: true,
          name: selfName,
          phone: selfPhone,
          status: selfStatus,
          headcount: selfStatus === 'not_attending' ? 0 : selfHeadcount,
          events: events.length > 1 ? selfEvents : [],
          note: selfNote,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Could not submit your RSVP.');
      setSelfDone(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not submit your RSVP.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id="personal-rsvp"
      style={{
        maxWidth: 560,
        margin: '24px auto 40px',
        padding: '0 16px',
      }}
    >
      <div className="panel" style={{ padding: '22px 20px' }}>
        {!selfMode ? (
          <>
            <div className="eyebrow">Personal RSVP</div>
            <h2 style={{ margin: '4px 0 6px', fontSize: 24 }}>Hi {guestName}</h2>

            {err && (
              <div className="notice bad" role="alert" style={{ margin: '10px 0' }}>
                {err}
              </div>
            )}

            {saved && !editing ? (
              <div style={{ marginTop: 12 }}>
                <div className="notice" style={{ marginBottom: 12 }}>
                  <strong>Your RSVP is saved: {STATUS_LABELS[saved.status]}</strong>
                  {saved.status !== 'not_attending' && (
                    <span> · {saved.headcount} {saved.headcount === 1 ? 'guest' : 'guests'}</span>
                  )}
                  {saved.events.length > 0 && (
                    <div className="small" style={{ marginTop: 4 }}>
                      Functions: {saved.events.join(', ')}
                    </div>
                  )}
                  {saved.note && (
                    <div className="small" style={{ marginTop: 4 }}>
                      Note: &ldquo;{saved.note}&rdquo;
                    </div>
                  )}
                </div>
                {!deadlinePassed && (
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => setEditing(true)}
                  >
                    Change my RSVP
                  </button>
                )}
              </div>
            ) : deadlinePassed ? (
              <p className="muted small" style={{ marginTop: 8 }}>
                The RSVP window for this event has closed. Please contact the host directly for updates.
              </p>
            ) : (
              <form onSubmit={submitOwnRsvp} style={{ marginTop: 12 }}>
                <div className="field">
                  <label>Will you be joining us?</label>
                  <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                    {(['attending', 'maybe', 'not_attending'] as ReplyStatus[]).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        className={`btn ${status === opt ? 'primary' : ''}`}
                        style={{ flex: '1 1 110px', minHeight: 44 }}
                        onClick={() => setStatus(opt)}
                      >
                        {STATUS_LABELS[opt]}
                      </button>
                    ))}
                  </div>
                </div>

                {status !== 'not_attending' && (
                  <div className="field">
                    <label htmlFor="rsvp-hc">
                      Number of guests <span className="hint">(up to {maxHeadcount})</span>
                    </label>
                    <select
                      id="rsvp-hc"
                      value={headcount}
                      onChange={(e) => setHeadcount(Number(e.target.value))}
                      style={{ minHeight: 44 }}
                    >
                      {Array.from({ length: Math.max(1, maxHeadcount) }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? 'person' : 'people'}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {status !== 'not_attending' && events.length > 1 && (
                  <div className="field">
                    <label>Which functions will you attend?</label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
                      {events.map((ev) => (
                        <label
                          key={ev}
                          style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 400, cursor: 'pointer' }}
                        >
                          <input
                            type="checkbox"
                            checked={selectedEvents.includes(ev)}
                            onChange={() => toggleEvent(selectedEvents, setSelectedEvents, ev)}
                            style={{ width: 18, height: 18 }}
                          />
                          <span>{ev}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="field">
                  <label htmlFor="rsvp-note">Message / wishes for the host (optional)</label>
                  <textarea
                    id="rsvp-note"
                    rows={2}
                    maxLength={400}
                    placeholder="Looking forward to celebrating with you!"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>

                <div className="row" style={{ gap: 8, marginTop: 14 }}>
                  <button
                    type="submit"
                    className="btn primary"
                    disabled={busy}
                    style={{ flex: 1, minHeight: 46 }}
                  >
                    {busy ? 'Saving RSVP…' : saved ? 'Update RSVP' : 'Confirm RSVP'}
                  </button>
                  {saved && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setEditing(false)}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            )}

            <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--line)', textAlign: 'center' }}>
              <button
                type="button"
                className="btn small"
                onClick={() => {
                  setSelfMode(true);
                  setErr('');
                }}
              >
                Not {guestName}? Tap here to RSVP separately
              </button>
            </div>
          </>
        ) : selfDone ? (
          <div style={{ textAlign: 'center', padding: '10px 0' }}>
            <h2 style={{ margin: '0 0 8px' }}>Thank you, {selfName}!</h2>
            <p className="muted small" style={{ margin: '0 0 14px' }}>
              Your separate RSVP has been sent to the host without changing {guestName}&apos;s response.
            </p>
            <button
              type="button"
              className="btn small"
              onClick={() => {
                setSelfMode(false);
                setSelfDone(false);
              }}
            >
              Back to invitation
            </button>
          </div>
        ) : (
          <>
            <div className="eyebrow">Forwarded Invitation RSVP</div>
            <h2 style={{ margin: '4px 0 6px', fontSize: 22 }}>Submit your own RSVP</h2>
            <p className="muted small" style={{ margin: '0 0 12px' }}>
              Received this link from {guestName}? Enter your own details below—this will never overwrite {guestName}&apos;s RSVP.
            </p>

            {err && (
              <div className="notice bad" role="alert" style={{ marginBottom: 10 }}>
                {err}
              </div>
            )}

            <form onSubmit={submitSelfAdded}>
              <div className="field">
                <label htmlFor="self-name">Your Full Name</label>
                <input
                  id="self-name"
                  type="text"
                  required
                  maxLength={100}
                  placeholder="Your name"
                  value={selfName}
                  onChange={(e) => setSelfName(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="self-phone">Your WhatsApp / Mobile Number</label>
                <input
                  id="self-phone"
                  type="tel"
                  required
                  maxLength={24}
                  placeholder="+91 98765 43210"
                  value={selfPhone}
                  onChange={(e) => setSelfPhone(e.target.value)}
                />
              </div>

              <div className="field">
                <label>Will you attend?</label>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                  {(['attending', 'maybe', 'not_attending'] as ReplyStatus[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      className={`btn ${selfStatus === opt ? 'primary' : ''}`}
                      style={{ flex: '1 1 110px', minHeight: 44 }}
                      onClick={() => setSelfStatus(opt)}
                    >
                      {STATUS_LABELS[opt]}
                    </button>
                  ))}
                </div>
              </div>

              {selfStatus !== 'not_attending' && (
                <div className="field">
                  <label htmlFor="self-hc">Number of guests</label>
                  <select
                    id="self-hc"
                    value={selfHeadcount}
                    onChange={(e) => setSelfHeadcount(Number(e.target.value))}
                    style={{ minHeight: 44 }}
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? 'person' : 'people'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {selfStatus !== 'not_attending' && events.length > 1 && (
                <div className="field">
                  <label>Which functions will you attend?</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
                    {events.map((ev) => (
                      <label key={ev} style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 400 }}>
                        <input
                          type="checkbox"
                          checked={selfEvents.includes(ev)}
                          onChange={() => toggleEvent(selfEvents, setSelfEvents, ev)}
                          style={{ width: 18, height: 18 }}
                        />
                        <span>{ev}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="field">
                <label htmlFor="self-note">Note (optional)</label>
                <textarea
                  id="self-note"
                  rows={2}
                  maxLength={400}
                  value={selfNote}
                  onChange={(e) => setSelfNote(e.target.value)}
                />
              </div>

              <div className="row" style={{ gap: 8, marginTop: 14 }}>
                <button type="submit" className="btn primary" disabled={busy} style={{ flex: 1, minHeight: 46 }}>
                  {busy ? 'Submitting…' : 'Submit My RSVP'}
                </button>
                <button type="button" className="btn" onClick={() => setSelfMode(false)}>
                  Back
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </section>
  );
}
