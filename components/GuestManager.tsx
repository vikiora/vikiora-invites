'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  DEFAULT_GROUPS,
  DEFAULT_WHATSAPP_TEMPLATE,
  SAMPLE_GUESTS_CSV,
  WHATSAPP_VARIABLES,
  buildPersonalizedInviteUrl,
  buildWaMeUrl,
  deriveGuestStatus,
  normalizeWhatsAppNumber,
  parseDelimitedGuests,
  parseGuestRows,
  renderWhatsAppMessage,
  type GuestDeliveryStatus,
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
  sentAt: string | null;
  sentVia: string | null;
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
  eventTitle: string;
  siteOrigin: string;
  initialPlan: PlanId;
  apiBlastsUsed: number;
  guests: ManagedGuest[];
};

type InputTab = 'file' | 'paste' | 'manual';
type StatusFilter = 'all' | GuestDeliveryStatus;

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function StatusBadge({ guest }: { guest: ManagedGuest }) {
  const st = deriveGuestStatus(guest);
  if (st === 'rsvp_yes') {
    const headcount = guest.people ?? 1;
    return (
      <div>
        <span className="pill ok">RSVP: Attending ({headcount})</span>
        {guest.note && <div className="muted small" style={{ marginTop: 4 }}>&ldquo;{guest.note}&rdquo;</div>}
      </div>
    );
  }
  if (st === 'rsvp_no') {
    return (
      <div>
        <span className="pill no">RSVP: Declined</span>
        {guest.note && <div className="muted small" style={{ marginTop: 4 }}>&ldquo;{guest.note}&rdquo;</div>}
      </div>
    );
  }
  if (st === 'rsvp_maybe') {
    const headcount = guest.people ?? 1;
    return (
      <div>
        <span className="pill warn">RSVP: Maybe ({headcount})</span>
        {guest.note && <div className="muted small" style={{ marginTop: 4 }}>&ldquo;{guest.note}&rdquo;</div>}
      </div>
    );
  }
  if (st === 'opened') {
    return (
      <div>
        <span className="pill info">Opened</span>
        <div className="muted small" style={{ marginTop: 4 }}>Opened {guest.opens}×</div>
      </div>
    );
  }
  if (st === 'sent') {
    return (
      <div>
        <span className="pill sent">Sent</span>
        <div className="muted small" style={{ marginTop: 4 }}>
          {guest.sentVia === 'vikiora_api' ? 'via Vikiora API' : 'via WhatsApp'}
        </div>
      </div>
    );
  }
  return <span className="pill">Not Sent</span>;
}

export default function GuestManager({
  manageKey,
  slug,
  eventTitle,
  siteOrigin,
  initialPlan,
  apiBlastsUsed,
  guests,
}: Props) {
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

  // Master WhatsApp Message & Delivery state
  const [waTemplate, setWaTemplate] = useState(DEFAULT_WHATSAPP_TEMPLATE);
  const waBoxRef = useRef<HTMLTextAreaElement>(null);
  const [optimisticSent, setOptimisticSent] = useState<Record<string, { sentAt: string; sentVia: string }>>({});
  const [apiUsed, setApiUsed] = useState(apiBlastsUsed);
  const [sendingApi, setSendingApi] = useState(false);

  // Table search, group filter, status filter, inline edit, copy toast
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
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

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`wa-master-${slug}`);
      if (saved) setWaTemplate(saved);
    } catch {
      /* storage blocked */
    }
  }, [slug]);

  function updateWaTemplate(next: string) {
    setWaTemplate(next);
    try {
      localStorage.setItem(`wa-master-${slug}`, next);
    } catch {
      /* ignore */
    }
  }

  function insertVariable(token: string) {
    const el = waBoxRef.current;
    if (!el) {
      updateWaTemplate(`${waTemplate}${waTemplate.endsWith(' ') || waTemplate.endsWith('\n') ? '' : ' '}${token}`);
      return;
    }
    const start = el.selectionStart ?? waTemplate.length;
    const end = el.selectionEnd ?? waTemplate.length;
    const next = waTemplate.slice(0, start) + token + waTemplate.slice(end);
    updateWaTemplate(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + token.length;
      el.setSelectionRange(pos, pos);
    });
  }

  // Merge server guest rows with optimistic local sent markers
  const mergedGuests = useMemo(
    () =>
      guests.map((g) => {
        const opt = optimisticSent[g.id];
        if (!opt || g.sentAt) return g;
        return { ...g, sentAt: opt.sentAt, sentVia: opt.sentVia };
      }),
    [guests, optimisticSent],
  );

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
    for (const g of mergedGuests) if (g.relationship) s.add(g.relationship);
    return Array.from(s).sort();
  }, [mergedGuests]);

  const statusCounts = useMemo(() => {
    let notSent = 0;
    let sent = 0;
    let opened = 0;
    let attending = 0;
    let attendingHeadcount = 0;
    let declined = 0;
    let maybe = 0;
    for (const g of mergedGuests) {
      const st = deriveGuestStatus(g);
      if (st === 'not_sent') notSent++;
      else if (st === 'sent') sent++;
      else if (st === 'opened') opened++;
      else if (st === 'rsvp_yes') {
        attending++;
        attendingHeadcount += g.people ?? 1;
      } else if (st === 'rsvp_no') declined++;
      else if (st === 'rsvp_maybe') maybe++;
    }
    return { notSent, sent, opened, attending, attendingHeadcount, declined, maybe };
  }, [mergedGuests]);

  const unsentValidGuests = useMemo(
    () => mergedGuests.filter((g) => !g.sentAt && normalizeWhatsAppNumber(g.phone).valid),
    [mergedGuests],
  );

  const filteredGuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mergedGuests.filter((g) => {
      if (groupFilter !== 'all' && (g.relationship || '') !== groupFilter) return false;
      if (statusFilter !== 'all' && deriveGuestStatus(g) !== statusFilter) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        (g.phone || '').toLowerCase().includes(q) ||
        (g.relationship || '').toLowerCase().includes(q) ||
        (g.customNote || '').toLowerCase().includes(q)
      );
    });
  }, [mergedGuests, search, groupFilter, statusFilter]);

  const resolvedOrigin = typeof window !== 'undefined' ? window.location.origin : siteOrigin;
  const apiQuotaTotal = caps.autoApiQuota;
  const apiQuotaRemaining = Math.max(0, apiQuotaTotal - apiUsed);

  const sampleGuest = mergedGuests[0] ?? {
    id: 'sample123',
    name: 'Mr. Rajesh Sharma & Family',
    customNote: 'Room 204 booked at Taj Palace',
  };
  const liveMessagePreview = renderWhatsAppMessage(waTemplate, {
    guestName: sampleGuest.name,
    eventTitle,
    customNote: sampleGuest.customNote,
    inviteLink: buildPersonalizedInviteUrl(resolvedOrigin, slug, sampleGuest.name, sampleGuest.id),
  });

  function handlePersonalWaSend(g: ManagedGuest) {
    const nowIso = new Date().toISOString();
    setOptimisticSent((prev) => ({ ...prev, [g.id]: { sentAt: nowIso, sentVia: 'wa_me' } }));
    fetch('/api/guests/send', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key: manageKey, mode: 'wa_me', guestIds: [g.id] }),
    })
      .then(() => router.refresh())
      .catch(() => {});
  }

  async function handleAutoSendAll() {
    setErr('');
    setOk('');
    if (apiQuotaTotal <= 0) {
      const msg = `Auto-Send All via Vikiora WhatsApp Business API is included with Gold Pass (100 blasts) and Platinum Pass (500 blasts). Your ${caps.planName} includes unlimited 1-Click Personal WhatsApp (wa.me) sending.`;
      openUpgrade('gold', msg);
      return;
    }
    if (unsentValidGuests.length === 0) {
      setOk('All guests with valid WhatsApp numbers have already been sent invitations.');
      return;
    }
    if (unsentValidGuests.length > apiQuotaRemaining) {
      const msg = `You have ${apiQuotaRemaining} Vikiora API blasts left, but ${unsentValidGuests.length} unsent guests are queued. Upgrade to Platinum Pass or add the ₹249 Extra WhatsApp API Pack.`;
      setErr(msg);
      openUpgrade('platinum', msg);
      return;
    }

    setSendingApi(true);
    try {
      const res = await fetch('/api/guests/send', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          key: manageKey,
          mode: 'vikiora_api',
          guestIds: unsentValidGuests.map((g) => g.id),
          messageTemplate: waTemplate,
          origin: resolvedOrigin,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 402) openUpgrade(activePlan === 'gold' ? 'platinum' : 'gold', d.error);
        throw new Error(d.error || 'Auto-send failed.');
      }
      const nowIso = new Date().toISOString();
      setOptimisticSent((prev) => {
        const next = { ...prev };
        for (const g of unsentValidGuests) next[g.id] = { sentAt: nowIso, sentVia: 'vikiora_api' };
        return next;
      });
      if (typeof d.apiBlastsUsed === 'number') setApiUsed(d.apiBlastsUsed);
      setOk(
        `Sent ${d.sent} invitation${d.sent === 1 ? '' : 's'} via Vikiora WhatsApp API${
          d.dispatchMode === 'simulated' ? ' (sandbox dispatch ready for live Meta token)' : ''
        }. ${d.apiBlastsRemaining} API blasts remaining.`,
      );
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Auto-send failed.');
    }
    setSendingApi(false);
  }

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

      {/* Master WhatsApp Message Composer & Auto-Send Hook */}
      <div className="panel gm-wa-panel" id="whatsapp-delivery">
        <div className="gm-wa-head">
          <div>
            <div className="eyebrow" style={{ marginBottom: 2 }}>WhatsApp Delivery</div>
            <h3 style={{ margin: 0 }}>Master WhatsApp Message &amp; Sender</h3>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button
              type="button"
              className="btn small"
              onClick={() => updateWaTemplate(DEFAULT_WHATSAPP_TEMPLATE)}
            >
              Reset Default
            </button>
          </div>
        </div>

        <p className="muted small" style={{ margin: '6px 0 10px' }}>
          Customize your master invitation message once. Click any variable pill to insert personalized guest fields:
        </p>

        <div className="gm-var-chips" role="group" aria-label="Insert message variables">
          {WHATSAPP_VARIABLES.map((v) => (
            <button key={v} type="button" className="gm-var-chip" onClick={() => insertVariable(v)}>
              + <code>{v}</code>
            </button>
          ))}
        </div>

        <div className="gm-wa-grid">
          <div>
            <label className="small" htmlFor="gm-wa-template" style={{ display: 'block', fontWeight: 600, marginBottom: 6 }}>
              Master Message Template
            </label>
            <textarea
              id="gm-wa-template"
              ref={waBoxRef}
              rows={6}
              value={waTemplate}
              onChange={(e) => updateWaTemplate(e.target.value)}
              placeholder="Write your personalized WhatsApp invitation message..."
            />
          </div>
          <div>
            <div className="small" style={{ fontWeight: 600, marginBottom: 6 }}>
              Live Preview ({sampleGuest.name})
            </div>
            <div className="gm-wa-preview" aria-live="polite">
              {liveMessagePreview}
            </div>
          </div>
        </div>

        {/* Dual Delivery Mode Bar */}
        <div className="gm-send-bar">
          <div className="gm-send-mode">
            <span className="pill ok">Free · Zero API Cost</span>
            <strong>1-Click Personal WhatsApp (<code>wa.me</code>)</strong>
            <span className="muted small">
              Available on all plans. Click <b>Send via WhatsApp</b> on any guest row below to send from your own WhatsApp number.
            </span>
          </div>

          <div className="gm-send-mode gm-send-mode-api">
            <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
              <span className={`pill ${apiQuotaTotal > 0 ? 'info' : 'warn'}`}>
                {apiQuotaTotal > 0
                  ? `${apiQuotaRemaining} / ${apiQuotaTotal} API Blasts Left`
                  : 'Gold & Platinum Feature'}
              </span>
              {apiQuotaTotal <= 0 && (
                <button
                  type="button"
                  className="btn small"
                  onClick={() => openUpgrade('gold', 'Unlock 100 automated Vikiora WhatsApp Business API blasts with Gold Pass.')}
                >
                  Upgrade to Gold
                </button>
              )}
            </div>
            <strong>Auto-Send All via Vikiora (WhatsApp Business API)</strong>
            <span className="muted small">
              {apiQuotaTotal > 0
                ? 'Automatically dispatch personalized invitations to all unsent guests in one click.'
                : 'Upgrade to Gold Pass (100 blasts) or Platinum Pass (500 blasts) for automated bulk delivery.'}
            </span>
            <div style={{ marginTop: 8 }}>
              <button
                type="button"
                className="btn primary small"
                disabled={sendingApi || (apiQuotaTotal > 0 && unsentValidGuests.length === 0)}
                onClick={handleAutoSendAll}
              >
                {sendingApi
                  ? 'Sending via Vikiora API…'
                  : apiQuotaTotal > 0
                    ? `Auto-Send All via Vikiora (${unsentValidGuests.length} unsent)`
                    : 'Auto-Send All via Vikiora (Gold/Platinum)'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Delivery & RSVP Tracking Dashboard + Guest Table */}
      <div className="panel">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <div className="eyebrow" style={{ marginBottom: 2 }}>Live Tracking</div>
            <h3 style={{ margin: 0 }}>Guest Delivery &amp; RSVP Dashboard ({filteredGuests.length})</h3>
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search guest name, number, or note…"
            style={{ maxWidth: 280, padding: '8px 12px', fontSize: 14 }}
          />
        </div>

        {/* Live Status KPI Strip */}
        <div className="gm-kpi-grid" aria-label="Live delivery and RSVP summary">
          <button
            type="button"
            className={`gm-kpi ${statusFilter === 'not_sent' ? 'on' : ''}`}
            onClick={() => setStatusFilter(statusFilter === 'not_sent' ? 'all' : 'not_sent')}
          >
            <b>{statusCounts.notSent}</b>
            <span>Not Sent</span>
          </button>
          <button
            type="button"
            className={`gm-kpi ${statusFilter === 'sent' ? 'on' : ''}`}
            onClick={() => setStatusFilter(statusFilter === 'sent' ? 'all' : 'sent')}
          >
            <b>{statusCounts.sent}</b>
            <span>Sent</span>
          </button>
          <button
            type="button"
            className={`gm-kpi ${statusFilter === 'opened' ? 'on' : ''}`}
            onClick={() => setStatusFilter(statusFilter === 'opened' ? 'all' : 'opened')}
          >
            <b>{statusCounts.opened}</b>
            <span>Opened</span>
          </button>
          <button
            type="button"
            className={`gm-kpi ok ${statusFilter === 'rsvp_yes' ? 'on' : ''}`}
            onClick={() => setStatusFilter(statusFilter === 'rsvp_yes' ? 'all' : 'rsvp_yes')}
          >
            <b>{statusCounts.attending}</b>
            <span>Attending ({statusCounts.attendingHeadcount} headcount)</span>
          </button>
          <button
            type="button"
            className={`gm-kpi no ${statusFilter === 'rsvp_no' ? 'on' : ''}`}
            onClick={() => setStatusFilter(statusFilter === 'rsvp_no' ? 'all' : 'rsvp_no')}
          >
            <b>{statusCounts.declined}</b>
            <span>Declined</span>
          </button>
        </div>

        {/* Status Filter Pills */}
        <div className="filter-bar" style={{ margin: '12px 0 8px' }}>
          <button type="button" className={`filter-pill ${statusFilter === 'all' ? 'on' : ''}`} onClick={() => setStatusFilter('all')}>
            All Statuses <span>{mergedGuests.length}</span>
          </button>
          <button type="button" className={`filter-pill ${statusFilter === 'not_sent' ? 'on' : ''}`} onClick={() => setStatusFilter('not_sent')}>
            Not Sent <span>{statusCounts.notSent}</span>
          </button>
          <button type="button" className={`filter-pill ${statusFilter === 'sent' ? 'on' : ''}`} onClick={() => setStatusFilter('sent')}>
            Sent <span>{statusCounts.sent}</span>
          </button>
          <button type="button" className={`filter-pill ${statusFilter === 'opened' ? 'on' : ''}`} onClick={() => setStatusFilter('opened')}>
            Opened <span>{statusCounts.opened}</span>
          </button>
          <button type="button" className={`filter-pill ${statusFilter === 'rsvp_yes' ? 'on' : ''}`} onClick={() => setStatusFilter('rsvp_yes')}>
            RSVP: Attending <span>{statusCounts.attending}</span>
          </button>
          <button type="button" className={`filter-pill ${statusFilter === 'rsvp_no' ? 'on' : ''}`} onClick={() => setStatusFilter('rsvp_no')}>
            RSVP: Declined <span>{statusCounts.declined}</span>
          </button>
        </div>

        {allGroups.length > 0 && (
          <div className="filter-bar" style={{ margin: '0 0 14px' }}>
            <button type="button" className={`filter-pill ${groupFilter === 'all' ? 'on' : ''}`} onClick={() => setGroupFilter('all')}>
              All Groups <span>{mergedGuests.length}</span>
            </button>
            {allGroups.map((grp) => (
              <button key={grp} type="button" className={`filter-pill ${groupFilter === grp ? 'on' : ''}`} onClick={() => setGroupFilter(grp)}>
                {grp} <span>{mergedGuests.filter((g) => g.relationship === grp).length}</span>
              </button>
            ))}
          </div>
        )}

        {filteredGuests.length === 0 ? (
          <p className="muted" style={{ margin: '8px 0 0' }}>
            {mergedGuests.length === 0
              ? 'No guests added yet. Upload a CSV/Excel file, paste from Sheets, or add a guest manually above.'
              : 'No guests match your search, status, or group filter.'}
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
                  <th>Send &amp; Live Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredGuests.map((g) => {
                  const isEditing = editingId === g.id;
                  const phoneCheck = normalizeWhatsAppNumber(g.phone);
                  const link = buildPersonalizedInviteUrl(resolvedOrigin, slug, g.name, g.id);
                  const compiledMsg = renderWhatsAppMessage(waTemplate, {
                    guestName: g.name,
                    eventTitle,
                    customNote: g.customNote,
                    inviteLink: link,
                  });
                  const waHref = buildWaMeUrl(phoneCheck.normalized || g.phone, compiledMsg);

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
                        <div className="gm-send-cell">
                          <a
                            className={`btn wa small ${!phoneCheck.valid ? 'gm-wa-dim' : ''}`}
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => handlePersonalWaSend(g)}
                          >
                            {g.sentAt ? 'Resend via WhatsApp' : 'Send via WhatsApp'}
                          </a>
                          <StatusBadge guest={g} />
                        </div>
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
