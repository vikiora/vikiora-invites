'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  DEFAULT_GROUPS,
  SAMPLE_GUESTS_CSV,
  buildPersonalizedInviteUrl,
  normalizeWhatsAppNumber,
  parseDelimitedGuests,
  parseGuestRows,
  type ParsedGuestInput,
} from '@/lib/guest-utils';
import { PLAN_ORDER, planConfig } from '@/lib/plans';
import { usePlanCaps } from '@/lib/use-plan-caps';
import type { PlanId } from '@/lib/types';
import UpgradeModal from './UpgradeModal';

export type ManagedGuest = {
  id: string;
  name: string;
  relationship: string | null;
  phone: string | null;
  customNote: string | null;
  code: string;
  opens: number;
  lastOpen: string | null;
  reply: string | null;
  people: number | null;
  note: string | null;
};

type Props = {
  manageKey: string;
  slug: string;
  siteOrigin: string;
  initialPlan: PlanId;
  guests: ManagedGuest[];
};

type InputTab = 'file' | 'paste' | 'manual';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

const replyPill = (r: string | null) =>
  r === 'yes' ? <span className="pill ok">Coming</span>
  : r === 'no' ? <span className="pill no">Not coming</span>
  : r === 'maybe' ? <span className="pill warn">Maybe</span>
  : <span className="pill">Pending</span>;

export default function GuestManager({ manageKey, slug, siteOrigin, initialPlan, guests }: Props) {
  const router = useRouter();
  const [activePlan, setActivePlan] = useState<PlanId>(initialPlan);
  const caps = usePlanCaps(activePlan);

  const [tab, setTab] = useState<InputTab>('file');
  const [consent, setConsent] = useState(false);
  const [dupMode, setDupMode] = useState<'skip' | 'update'>('skip');
  const [pasteText, setPasteText] = useState('');
  const [fileParsed, setFileParsed] = useState<ParsedGuestInput[]>([]);
  const [fileName, setFileName] = useState('');

  // Quick manual add
  const [mName, setMName] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mGroup, setMGroup] = useState('');
  const [mNote, setMNote] = useState('');

  // Table search, group filter, inline edit, copy toast
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({ guestName: '', whatsappNumber: '', sideGroup: '', customNote: '' });
  const [copiedId, setCopiedId] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [upgradeModal, setUpgradeModal] = useState<{ open: boolean; required: PlanId; reason?: string }>({
    open: false,
    required: 'silver',
  });

  const existingPhones = useMemo(() => {
    const s = new Set<string>();
    for (const g of guests) {
      if (g.phone) s.add(normalizeWhatsAppNumber(g.phone).normalized);
    }
    return s;
  }, [guests]);

  const pasteParsed = useMemo(() => parseDelimitedGuests(pasteText), [pasteText]);
  const activeBatch = tab === 'file' ? fileParsed : tab === 'paste' ? pasteParsed : [];

  const batchStats = useMemo(() => {
    let duplicates = 0;
    let invalid = 0;
    const seen = new Set(existingPhones);
    for (const row of activeBatch) {
      if (!row.phoneValid) invalid++;
      if (row.whatsappNumber && seen.has(row.whatsappNumber)) duplicates++;
      else if (row.whatsappNumber) seen.add(row.whatsappNumber);
    }
    const netNew = dupMode === 'skip' ? Math.max(0, activeBatch.length - duplicates) : Math.max(0, activeBatch.length - duplicates);
    return { total: activeBatch.length, duplicates, invalid, netNew };
  }, [activeBatch, existingPhones, dupMode]);

  const remaining = Math.max(0, caps.maxGuests - guests.length);
  const pct = Math.min(100, Math.round((guests.length / Math.max(1, caps.maxGuests)) * 100));
  const atCap = guests.length >= caps.maxGuests;
  const nextUpgrade: PlanId =
    activePlan === 'free' ? 'silver' : activePlan === 'silver' ? 'gold' : 'platinum';

  const openUpgrade = (required: PlanId, reason?: string) =>
    setUpgradeModal({ open: true, required, reason });

  function downloadSampleCsv() {
    const blob = new Blob([SAMPLE_GUESTS_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vikiora-sample-guests.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleFileUpload(file: File | undefined) {
    if (!file) return;
    setErr('');
    setFileName(file.name);
    try {
      if (/\.xlsx?$/i.test(file.name)) {
        const XLSX = await import('xlsx');
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const firstSheet = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<string[]>(firstSheet, { header: 1, defval: '' });
        setFileParsed(parseGuestRows(rows.map((r) => (Array.isArray(r) ? r.map(String) : []))));
      } else {
        const text = await file.text();
        setFileParsed(parseDelimitedGuests(text));
      }
    } catch {
      setErr('Could not read that file. Please upload a valid .csv or .xlsx spreadsheet.');
      setFileParsed([]);
    }
  }

  async function submitGuests(rows: ParsedGuestInput[]) {
    setErr('');
    setOk('');
    if (!rows.length) {
      setErr('No valid guest rows found.');
      return;
    }
    if (!consent) {
      setErr('Please confirm you have permission from these guests before adding them.');
      return;
    }

    // Count net-new guests against active plan cap
    let dupCount = 0;
    const seen = new Set(existingPhones);
    for (const r of rows) {
      if (r.whatsappNumber && seen.has(r.whatsappNumber)) dupCount++;
      else if (r.whatsappNumber) seen.add(r.whatsappNumber);
    }
    const netNew = Math.max(0, rows.length - dupCount);
    if (guests.length + netNew > caps.maxGuests) {
      const msg = `Guest limit exceeded: your ${caps.planName} allows ${caps.maxGuests} guests (${guests.length} used, ${netNew} new). Upgrade your Event Pass to add more guests.`;
      setErr(msg);
      openUpgrade(nextUpgrade, msg);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/guests', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          key: manageKey,
          consent: true,
          mode: dupMode,
          guests: rows.map((r) => ({
            guestName: r.guestName,
            whatsappNumber: r.whatsappNumber,
            sideGroup: r.sideGroup,
            customNote: r.customNote,
          })),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 402) openUpgrade(nextUpgrade, d.error);
        throw new Error(d.error || 'Could not add guests.');
      }
      const parts = [];
      if (d.added) parts.push(`Added ${d.added}`);
      if (d.updated) parts.push(`Updated ${d.updated}`);
      if (d.skipped) parts.push(`Skipped ${d.skipped} duplicate${d.skipped > 1 ? 's' : ''}`);
      setOk(parts.join(' · ') || 'Guest list updated.');
      setPasteText('');
      setFileParsed([]);
      setFileName('');
      setMName('');
      setMPhone('');
      setMGroup('');
      setMNote('');
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not add guests.');
    }
    setBusy(false);
  }

  async function addManual(e: React.FormEvent) {
    e.preventDefault();
    const guestName = mName.replace(/\s+/g, ' ').trim();
    if (!guestName) {
      setErr('Guest Name is required.');
      return;
    }
    const { normalized, valid } = normalizeWhatsAppNumber(mPhone);
    if (!normalized) {
      setErr('WhatsApp Number is required.');
      return;
    }
    await submitGuests([
      {
        guestName,
        whatsappNumber: normalized,
        phoneValid: valid,
        sideGroup: mGroup.trim(),
        customNote: mNote.trim(),
      },
    ]);
  }

  function startEdit(g: ManagedGuest) {
    setEditingId(g.id);
    setEditDraft({
      guestName: g.name,
      whatsappNumber: g.phone || '',
      sideGroup: g.relationship || '',
      customNote: g.customNote || '',
    });
  }

  async function saveEdit(guestId: string) {
    setBusy(true);
    setErr('');
    try {
      const res = await fetch('/api/guests', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key: manageKey, guestId, ...editDraft }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Could not update guest.');
      setEditingId(null);
      setOk('Guest updated.');
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not update guest.');
    }
    setBusy(false);
  }

  async function removeGuest(guestId: string) {
    setBusy(true);
    setErr('');
    try {
      await fetch('/api/guests', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key: manageKey, guestId }),
      });
      router.refresh();
    } catch {
      setErr('Could not remove guest.');
    }
    setBusy(false);
  }

  const allGroups = useMemo(() => {
    const s = new Set<string>();
    for (const g of guests) if (g.relationship) s.add(g.relationship);
    return Array.from(s).sort();
  }, [guests]);

  const filteredGuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter((g) => {
      if (groupFilter !== 'all' && (g.relationship || '') !== groupFilter) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        (g.phone || '').toLowerCase().includes(q) ||
        (g.relationship || '').toLowerCase().includes(q) ||
        (g.customNote || '').toLowerCase().includes(q)
      );
    });
  }, [guests, search, groupFilter]);

  const resolvedOrigin = typeof window !== 'undefined' ? window.location.origin : siteOrigin;

  return (
    <section className="gm-wrap" aria-label="Manage and Send Invitations">
      {/* Live Plan Quota Meter */}
      <div className="panel gm-quota-card">
        <div className="gm-quota-top">
          <div>
            <div className="eyebrow" style={{ marginBottom: 2 }}>Manage &amp; Send Invitations</div>
            <h2 style={{ margin: 0, fontSize: 28 }} data-guest-quota="true">
              {guests.length} / {caps.maxGuests} Guests Used — {caps.planName}
            </h2>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button
              type="button"
              className="btn small primary"
              onClick={() => openUpgrade(nextUpgrade, `Upgrade to ${planConfig[nextUpgrade].name} for up to ${planConfig[nextUpgrade].maxGuests} guests`)}
            >
              Upgrade Plan
            </button>
          </div>
        </div>

        <div className="gm-meter" role="progressbar" aria-valuenow={guests.length} aria-valuemin={0} aria-valuemax={caps.maxGuests}>
          <div
            className={`gm-meter-fill ${pct >= 100 ? 'full' : pct >= 80 ? 'warn' : ''}`}
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="gm-quota-foot">
          <span className="muted small">
            {atCap
              ? `Guest cap reached (${caps.maxGuests}/${caps.maxGuests}). Upgrade to add more guests.`
              : `${remaining} guest slot${remaining === 1 ? '' : 's'} remaining · ${caps.autoApiQuota} automated API blasts included`}
          </span>
          <div className="tpm-pills" role="tablist" aria-label="Test Plan Mode">
            {PLAN_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activePlan === id}
                className={`tpm-pill ${activePlan === id ? 'on' : ''}`}
                onClick={() => setActivePlan(id)}
              >
                {planConfig[id].shortName} ({planConfig[id].maxGuests})
              </button>
            ))}
          </div>
        </div>
      </div>

      {atCap && (
        <div className="gate-lock" role="alert" style={{ marginTop: 14 }}>
          <div>
            <strong>Guest limit reached on {caps.planName} ({guests.length} / {caps.maxGuests})</strong>
            <p className="muted small" style={{ margin: '2px 0 0' }}>
              Upgrade to {planConfig[nextUpgrade].name} ({planConfig[nextUpgrade].priceLabel}) to unlock up to {planConfig[nextUpgrade].maxGuests} personalized guest links.
            </p>
          </div>
          <button type="button" className="btn small primary" onClick={() => openUpgrade(nextUpgrade)}>
            Upgrade Plan
          </button>
        </div>
      )}

      {err && <div className="notice bad" role="alert" style={{ marginTop: 14 }}>{err}</div>}
      {ok && <div className="notice ok" role="status" style={{ marginTop: 14 }}>{ok}</div>}

      {/* Add Guests Panel (3 friction-free input methods) */}
      <div className="panel">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Add Guests</h3>
          <div className="gm-tabs" role="tablist" aria-label="Guest input method">
            <button type="button" role="tab" aria-selected={tab === 'file'} className={`filter-pill ${tab === 'file' ? 'on' : ''}`} onClick={() => setTab('file')}>
              CSV / Excel Upload
            </button>
            <button type="button" role="tab" aria-selected={tab === 'paste'} className={`filter-pill ${tab === 'paste' ? 'on' : ''}`} onClick={() => setTab('paste')}>
              Copy-Paste (Sheets / Excel)
            </button>
            <button type="button" role="tab" aria-selected={tab === 'manual'} className={`filter-pill ${tab === 'manual' ? 'on' : ''}`} onClick={() => setTab('manual')}>
              Quick Manual Add
            </button>
          </div>
        </div>

        <label className="gm-consent">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>I confirm I have permission from these guests to send them this invitation (privacy consent required).</span>
        </label>

        {/* Tab 1: CSV / Excel File Upload */}
        {tab === 'file' && (
          <div className="gm-tab-body">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <p className="muted small" style={{ margin: 0 }}>
                Upload any <code>.csv</code> or <code>.xlsx</code> file. Headers (<code>Guest Name</code>, <code>WhatsApp Number</code>, <code>Side / Group</code>, <code>Custom Note</code>) are matched automatically.
              </p>
              <button type="button" className="btn small" onClick={downloadSampleCsv}>
                Download Sample CSV
              </button>
            </div>
            <input
              type="file"
              accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              disabled={atCap}
              onChange={(e) => {
                handleFileUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            {fileName && <p className="muted small" style={{ marginTop: 8 }}>Loaded: <b>{fileName}</b> ({fileParsed.length} rows detected)</p>}
          </div>
        )}

        {/* Tab 2: Direct Copy-Paste */}
        {tab === 'paste' && (
          <div className="gm-tab-body">
            <p className="muted small" style={{ marginTop: 0 }}>
              Select columns in Excel or Google Sheets and press <b>Ctrl+V / Cmd+V</b> below (tab-separated or comma-separated).
            </p>
            <textarea
              rows={5}
              disabled={atCap}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={'Mr. Rajesh Sharma & Family\t9876543210\tGroom Side\tRoom 204 booked at Taj\nMrs. Meera Iyer & Family\t9845012345\tBride Side\tJoin us early for Haldi'}
            />
          </div>
        )}

        {/* Tab 3: Quick Manual Add */}
        {tab === 'manual' && (
          <form className="gm-manual-form" onSubmit={addManual}>
            <input
              type="text"
              placeholder="Guest Name * (e.g. Mr. Rajesh Sharma & Family)"
              value={mName}
              onChange={(e) => setMName(e.target.value)}
              maxLength={80}
              disabled={atCap}
              required
            />
            <input
              type="tel"
              placeholder="WhatsApp Number * (e.g. 9876543210)"
              value={mPhone}
              onChange={(e) => setMPhone(e.target.value)}
              maxLength={24}
              disabled={atCap}
              required
            />
            <input
              type="text"
              list="vikiora-groups"
              placeholder="Side / Group (optional)"
              value={mGroup}
              onChange={(e) => setMGroup(e.target.value)}
              maxLength={60}
              disabled={atCap}
            />
            <datalist id="vikiora-groups">
              {DEFAULT_GROUPS.map((g) => <option key={g} value={g} />)}
            </datalist>
            <input
              type="text"
              placeholder="Custom Note (optional)"
              value={mNote}
              onChange={(e) => setMNote(e.target.value)}
              maxLength={200}
              disabled={atCap}
            />
            <button type="submit" className="btn primary small" disabled={busy || atCap}>
              Add Guest
            </button>
          </form>
        )}

        {/* Batch Preview & Duplicate Handling for File / Paste */}
        {(tab === 'file' || tab === 'paste') && activeBatch.length > 0 && (
          <div className="gm-preview-box">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <strong className="small">
                Preview: {batchStats.total} row{batchStats.total === 1 ? '' : 's'}
                {batchStats.duplicates > 0 && <span className="pill warn" style={{ marginLeft: 8 }}>{batchStats.duplicates} duplicate{batchStats.duplicates > 1 ? 's' : ''}</span>}
                {batchStats.invalid > 0 && <span className="pill no" style={{ marginLeft: 8 }}>{batchStats.invalid} invalid number{batchStats.invalid > 1 ? 's' : ''}</span>}
              </strong>

              {batchStats.duplicates > 0 && (
                <div className="row" style={{ gap: 10 }}>
                  <label className="small"><input type="radio" name="dupMode" checked={dupMode === 'skip'} onChange={() => setDupMode('skip')} /> Skip duplicates</label>
                  <label className="small"><input type="radio" name="dupMode" checked={dupMode === 'update'} onChange={() => setDupMode('update')} /> Update existing</label>
                </div>
              )}
            </div>

            <div className="table-wrap" style={{ marginTop: 0 }}>
              <table>
                <thead>
                  <tr><th>Guest Name</th><th>WhatsApp Number</th><th>Side / Group</th><th>Custom Note</th></tr>
                </thead>
                <tbody>
                  {activeBatch.slice(0, 8).map((r, i) => {
                    const isDup = !!(r.whatsappNumber && existingPhones.has(r.whatsappNumber));
                    return (
                      <tr key={i}>
                        <td>{r.guestName} {isDup && <span className="pill warn">Duplicate</span>}</td>
                        <td>
                          {r.whatsappNumber || '—'}
                          {!r.phoneValid && <span className="pill no" style={{ marginLeft: 6 }}>Check number</span>}
                        </td>
                        <td>{r.sideGroup || '—'}</td>
                        <td>{r.customNote || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {activeBatch.length > 8 && <p className="muted small" style={{ margin: '8px 0 0' }}>…and {activeBatch.length - 8} more rows</p>}
            </div>

            <div className="row" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="btn primary small"
                disabled={busy || atCap}
                onClick={() => submitGuests(activeBatch)}
              >
                {busy ? 'Importing…' : `Import ${activeBatch.length} Guest${activeBatch.length === 1 ? '' : 's'}`}
              </button>
              <button
                type="button"
                className="btn small"
                onClick={() => { setFileParsed([]); setFileName(''); setPasteText(''); }}
              >
                Clear Preview
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Searchable, Group-Filterable, Editable Guest Table */}
      <div className="panel">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Guest List &amp; Personalized Links ({filteredGuests.length})</h3>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search guest name, number, or note…"
            style={{ maxWidth: 280, padding: '8px 12px', fontSize: 14 }}
          />
        </div>

        {allGroups.length > 0 && (
          <div className="filter-bar" style={{ margin: '0 0 14px' }}>
            <button type="button" className={`filter-pill ${groupFilter === 'all' ? 'on' : ''}`} onClick={() => setGroupFilter('all')}>
              All Groups <span>{guests.length}</span>
            </button>
            {allGroups.map((grp) => (
              <button key={grp} type="button" className={`filter-pill ${groupFilter === grp ? 'on' : ''}`} onClick={() => setGroupFilter(grp)}>
                {grp} <span>{guests.filter((g) => g.relationship === grp).length}</span>
              </button>
            ))}
          </div>
        )}

        {filteredGuests.length === 0 ? (
          <p className="muted" style={{ margin: '8px 0 0' }}>
            {guests.length === 0
              ? 'No guests added yet. Upload a CSV/Excel file, paste from Sheets, or add a guest manually above.'
              : 'No guests match your search or group filter.'}
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Guest Name</th>
                  <th>WhatsApp Number</th>
                  <th>Side / Group</th>
                  <th>Custom Note</th>
                  <th>Personalized Link &amp; Actions</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredGuests.map((g) => {
                  const isEditing = editingId === g.id;
                  const phoneCheck = normalizeWhatsAppNumber(g.phone);
                  const link = buildPersonalizedInviteUrl(resolvedOrigin, slug, g.name, g.id);

                  if (isEditing) {
                    return (
                      <tr key={g.id}>
                        <td><input type="text" value={editDraft.guestName} onChange={(e) => setEditDraft({ ...editDraft, guestName: e.target.value })} /></td>
                        <td><input type="tel" value={editDraft.whatsappNumber} onChange={(e) => setEditDraft({ ...editDraft, whatsappNumber: e.target.value })} /></td>
                        <td><input type="text" value={editDraft.sideGroup} onChange={(e) => setEditDraft({ ...editDraft, sideGroup: e.target.value })} /></td>
                        <td><input type="text" value={editDraft.customNote} onChange={(e) => setEditDraft({ ...editDraft, customNote: e.target.value })} /></td>
                        <td colSpan={2}>
                          <div className="row" style={{ gap: 6 }}>
                            <button type="button" className="btn primary small" disabled={busy} onClick={() => saveEdit(g.id)}>Save</button>
                            <button type="button" className="btn small" onClick={() => setEditingId(null)}>Cancel</button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={g.id}>
                      <td><strong>{g.name}</strong></td>
                      <td>
                        <div>{g.phone || '—'}</div>
                        {!phoneCheck.valid && (
                          <button type="button" className="pill no" style={{ border: 0, cursor: 'pointer', marginTop: 4 }} onClick={() => startEdit(g)}>
                            ⚠ Invalid number · Fix
                          </button>
                        )}
                      </td>
                      <td>{g.relationship ? <span className="pill">{g.relationship}</span> : '—'}</td>
                      <td className="small muted">{g.customNote || '—'}</td>
                      <td>
                        <div className="row" style={{ gap: 6 }}>
                          <button
                            type="button"
                            className="btn small"
                            onClick={async () => {
                              if (await copyText(link)) {
                                setCopiedId(g.id);
                                setTimeout(() => setCopiedId(''), 1600);
                              }
                            }}
                          >
                            {copiedId === g.id ? 'Copied!' : 'Copy Link'}
                          </button>
                          <a className="btn small" href={link} target="_blank" rel="noopener noreferrer">
                            Preview as Guest
                          </a>
                          <button type="button" className="btn small" onClick={() => startEdit(g)}>Edit</button>
                          <button type="button" className="btn small danger" disabled={busy} onClick={() => removeGuest(g.id)}>Remove</button>
                        </div>
                      </td>
                      <td data-slot="guest-send-actions">
                        {replyPill(g.reply)}
                        {g.opens > 0 && <div className="muted small" style={{ marginTop: 4 }}>Opened {g.opens}×</div>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <UpgradeModal
        open={upgradeModal.open}
        currentPlan={activePlan}
        requiredPlan={upgradeModal.required}
        reason={upgradeModal.reason}
        onClose={() => setUpgradeModal((m) => ({ ...m, open: false }))}
        onActivatePlan={(next) => setActivePlan(next)}
      />
    </section>
  );
}
