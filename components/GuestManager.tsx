'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  DEFAULT_GROUPS,
  DEFAULT_WHATSAPP_TEMPLATE,
  SAMPLE_GUESTS_CSV,
  SAMPLE_GUESTS_ROWS,
  WHATSAPP_VARIABLES,
  buildTokenInviteUrl,
  buildWaMeUrl,
  clampHeadcount,
  deriveGuestStatus,
  formatPhoneDisplay,
  normalizeWhatsAppNumber,
  parseDelimitedGuests,
  parseGuestRows,
  renderWhatsAppMessage,
  validateMessageTemplate,
  type ParsedGuestInput,
} from '@/lib/guest-utils';
import type { PlanId } from '@/lib/types';

export type ManagedGuest = {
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

type Props = {
  manageKey: string;
  slug: string;
  hostNames: string;
  eventTitle: string;
  eventDate: string;
  eventFunctions: string[];
  siteOrigin: string;
  initialPlan: PlanId;
  guests: ManagedGuest[];
  initialSelfAdded: ManagedGuest[];
  mode?: 'prep' | 'full';
  onGuestCountChange?: (count: number) => void;
};

type SavedContact = {
  id: string;
  guestName: string;
  whatsappNumber: string;
  defaultGroup: string;
  defaultNote: string;
};

type MainTab = 'send' | 'import' | 'template' | 'self_added';
type SendFilter = 'all' | 'not_sent' | 'sent' | 'opened' | 'responded';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function fmtShortTime(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function StatusBadge({ guest }: { guest: ManagedGuest }) {
  const st = deriveGuestStatus(guest);
  if (st === 'rsvp_yes') {
    const hc = guest.people ?? 1;
    return (
      <div>
        <span className="pill ok">Attending ({hc})</span>
        {guest.rsvpSource === 'marked_by_host' && <span className="muted small" style={{ marginLeft: 6 }}>manual</span>}
        {guest.rsvpEvents.length > 0 && (
          <div className="muted small" style={{ marginTop: 3 }}>{guest.rsvpEvents.join(', ')}</div>
        )}
        {guest.note && <div className="muted small" style={{ marginTop: 3 }}>&ldquo;{guest.note}&rdquo;</div>}
      </div>
    );
  }
  if (st === 'rsvp_no') {
    return (
      <div>
        <span className="pill no">Not attending</span>
        {guest.rsvpSource === 'marked_by_host' && <span className="muted small" style={{ marginLeft: 6 }}>manual</span>}
        {guest.note && <div className="muted small" style={{ marginTop: 3 }}>&ldquo;{guest.note}&rdquo;</div>}
      </div>
    );
  }
  if (st === 'rsvp_maybe') {
    const hc = guest.people ?? 1;
    return (
      <div>
        <span className="pill warn">Maybe ({hc})</span>
        {guest.rsvpSource === 'marked_by_host' && <span className="muted small" style={{ marginLeft: 6 }}>manual</span>}
        {guest.note && <div className="muted small" style={{ marginTop: 3 }}>&ldquo;{guest.note}&rdquo;</div>}
      </div>
    );
  }
  if (st === 'opened') {
    return (
      <div>
        <span className="pill info">Opened ({guest.opens}×)</span>
        {guest.openedAt && <div className="muted small" style={{ marginTop: 3 }}>{fmtShortTime(guest.openedAt)}</div>}
      </div>
    );
  }
  if (st === 'sent') {
    return (
      <div>
        <span className="pill sent">Sent</span>
        {guest.sentAt && <div className="muted small" style={{ marginTop: 3 }}>{fmtShortTime(guest.sentAt)}</div>}
      </div>
    );
  }
  return <span className="pill">Not sent</span>;
}

export default function GuestManager({
  manageKey,
  slug,
  hostNames,
  eventTitle,
  eventDate,
  eventFunctions,
  siteOrigin,
  guests: initialGuests,
  initialSelfAdded,
  mode = 'full',
  onGuestCountChange,
}: Props) {
  const isPrep = mode === 'prep';
  const [guests, setGuests] = useState<ManagedGuest[]>(initialGuests);
  const [selfAdded, setSelfAdded] = useState<ManagedGuest[]>(initialSelfAdded);
  const [tab, setTab] = useState<MainTab>(initialGuests.length === 0 ? 'import' : 'send');
  const [refreshing, setRefreshing] = useState(false);

  // Filters & search on Send Invitations screen
  const [filter, setFilter] = useState<SendFilter>('all');
  const [groupFilter, setGroupFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const lastSentIdRef = useRef<string | null>(null);

  // Message template state (persisted per invitation in localStorage)
  const storageKey = `vk_wa_tpl_${slug}`;
  const [template, setTemplate] = useState(DEFAULT_WHATSAPP_TEMPLATE);
  const [templateDraft, setTemplateDraft] = useState(DEFAULT_WHATSAPP_TEMPLATE);
  const [templateErr, setTemplateErr] = useState('');
  const [templateSaved, setTemplateSaved] = useState('');

  // Import state
  const [defaultCC, setDefaultCC] = useState('91');
  const [importMode, setImportMode] = useState<'saved' | 'file' | 'paste' | 'manual'>('file');
  const [savedContacts, setSavedContacts] = useState<SavedContact[]>([]);
  const [savedLoaded, setSavedLoaded] = useState(false);
  const [savedSearch, setSavedSearch] = useState('');
  const [selectedSavedIds, setSelectedSavedIds] = useState<Record<string, boolean>>({});
  const [pasteText, setPasteText] = useState('');
  const [previewRows, setPreviewRows] = useState<ParsedGuestInput[]>([]);
  const [consent, setConsent] = useState(true);
  const [manualName, setManualName] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualGroup, setManualGroup] = useState('');
  const [manualHeadcount, setManualHeadcount] = useState(1);
  const [manualNote, setManualNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  // Manual RSVP modal state
  const [rsvpTarget, setRsvpTarget] = useState<ManagedGuest | null>(null);
  const [mStatus, setMStatus] = useState<'attending' | 'not_attending' | 'maybe'>('attending');
  const [mHeadcount, setMHeadcount] = useState(1);
  const [mEvents, setMEvents] = useState<string[]>(eventFunctions);
  const [mNote, setMNote] = useState('');

  // Self-added merge target map
  const [mergeTargets, setMergeTargets] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved && saved.includes('{invite_link}')) {
        setTemplate(saved);
        setTemplateDraft(saved);
      }
    } catch {
      /* ignore */
    }
  }, [storageKey]);

  const refreshData = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await fetch(`/api/guests?key=${encodeURIComponent(manageKey)}`, { cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        if (Array.isArray(d.guests)) setGuests(d.guests);
        if (Array.isArray(d.selfAdded)) setSelfAdded(d.selfAdded);
      }
    } catch {
      /* ignore */
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, [manageKey]);

  useEffect(() => {
    onGuestCountChange?.(guests.length);
  }, [guests.length, onGuestCountChange]);

  // Load host's Saved Guest Book + previous invitation guests for 1-click reuse
  useEffect(() => {
    let active = true;
    fetch('/api/contacts', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { contacts: [] }))
      .then((d) => {
        if (!active) return;
        const list: SavedContact[] = Array.isArray(d.contacts) ? d.contacts : [];
        setSavedContacts(list);
        setSavedLoaded(true);
        if (list.length > 0) {
          const allChecked: Record<string, boolean> = {};
          for (const c of list) allChecked[c.id] = true;
          setSelectedSavedIds(allChecked);
          setImportMode((prev) => (prev === 'file' ? 'saved' : prev));
        }
      })
      .catch(() => {
        if (active) setSavedLoaded(true);
      });
    return () => { active = false; };
  }, []);

  const filteredSavedContacts = useMemo(() => {
    const q = savedSearch.trim().toLowerCase();
    if (!q) return savedContacts;
    return savedContacts.filter(
      (c) =>
        c.guestName.toLowerCase().includes(q) ||
        c.whatsappNumber.toLowerCase().includes(q) ||
        c.defaultGroup.toLowerCase().includes(q),
    );
  }, [savedContacts, savedSearch]);

  const selectedSavedCount = useMemo(
    () => savedContacts.filter((c) => selectedSavedIds[c.id]).length,
    [savedContacts, selectedSavedIds],
  );

  function loadSelectedSavedIntoPreview() {
    const chosen = savedContacts.filter((c) => selectedSavedIds[c.id]);
    if (!chosen.length) {
      setErr('Select at least one saved guest first.');
      return;
    }
    setErr('');
    const rawRows: string[][] = [
      ['Name', 'Phone', 'Group', 'Headcount', 'Note'],
      ...chosen.map((c) => [
        c.guestName,
        c.whatsappNumber,
        c.defaultGroup || '',
        '1',
        c.defaultNote || '',
      ]),
    ];
    const existingPhones = new Set(guests.map((g) => (g.phone || '').replace(/\D/g, '')).filter(Boolean));
    setPreviewRows(parseGuestRows(rawRows, defaultCC, existingPhones));
    setOk(`Loaded ${chosen.length} saved guest${chosen.length === 1 ? '' : 's'} into preview — review or modify any details below, then click Save.`);
  }

  // Periodic background refresh every 30s so host sees live RSVPs
  useEffect(() => {
    if (isPrep) return;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') refreshData(true);
    }, 30_000);
    return () => clearInterval(id);
  }, [refreshData, isPrep]);

  // Auto-scroll to & highlight next unsent guest when host returns from WhatsApp
  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState === 'hidden') return;
      if (!lastSentIdRef.current) return;
      lastSentIdRef.current = null;
      const nextUnsent = guests.find((g) => !g.sentAt && !!g.phone);
      if (!nextUnsent) return;
      setHighlightedId(nextUnsent.id);
      const el = document.getElementById(`guest-row-${nextUnsent.id}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    };
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('focus', onReturn);
    return () => {
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('focus', onReturn);
    };
  }, [guests]);

  const existingPhones = useMemo(
    () => guests.map((g) => (g.phone || '').replace(/\D/g, '')).filter(Boolean),
    [guests],
  );

  const groups = useMemo(() => {
    const s = new Set<string>();
    for (const g of guests) if (g.relationship) s.add(g.relationship);
    return Array.from(s).sort();
  }, [guests]);

  // Summary counts
  const summary = useMemo(() => {
    const total = guests.length;
    let sent = 0;
    let opened = 0;
    let attending = 0;
    let attendingHeadcount = 0;
    let notAttending = 0;
    let maybe = 0;
    let pending = 0;
    const perFunction: Record<string, number> = {};
    for (const fn of eventFunctions) perFunction[fn] = 0;

    for (const g of guests) {
      if (g.sentAt) sent++;
      if (g.opens > 0) opened++;
      if (g.reply === 'yes') {
        attending++;
        const hc = g.people ?? 1;
        attendingHeadcount += hc;
        for (const fn of g.rsvpEvents) {
          perFunction[fn] = (perFunction[fn] || 0) + hc;
        }
      } else if (g.reply === 'no') {
        notAttending++;
      } else if (g.reply === 'maybe') {
        maybe++;
      } else {
        pending++;
      }
    }
    return { total, sent, opened, attending, attendingHeadcount, notAttending, maybe, pending, perFunction };
  }, [guests, eventFunctions]);

  const filteredGuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter((g) => {
      if (groupFilter !== 'all' && (g.relationship || '') !== groupFilter) return false;
      if (filter === 'not_sent' && g.sentAt) return false;
      if (filter === 'sent' && !g.sentAt) return false;
      if (filter === 'opened' && g.opens <= 0) return false;
      if (filter === 'responded' && !g.reply) return false;
      if (q) {
        const hit =
          g.name.toLowerCase().includes(q) ||
          (g.phone || '').toLowerCase().includes(q) ||
          (g.relationship || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [guests, filter, groupFilter, search]);

  function renderForGuest(g: ManagedGuest): string {
    const inviteLink = buildTokenInviteUrl(siteOrigin, g.code);
    return renderWhatsAppMessage(template, {
      guestName: g.name,
      hostNames,
      eventTitle,
      eventDate,
      customNote: g.customNote,
      inviteLink,
    });
  }

  function handleSendClick(g: ManagedGuest) {
    const msg = renderForGuest(g);
    const waUrl = buildWaMeUrl(g.phone, msg);
    const nowIso = new Date().toISOString();

    // Optimistic UI update
    lastSentIdRef.current = g.id;
    setHighlightedId(null);
    setGuests((prev) =>
      prev.map((row) => (row.id === g.id ? { ...row, sentAt: row.sentAt || nowIso, sentVia: 'wa_me' } : row)),
    );

    // Fire-and-forget DB mark as sent (never sends WhatsApp from server)
    fetch('/api/guests/send', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key: manageKey, guestIds: [g.id] }),
      keepalive: true,
    }).catch(() => {});

    // Open host's own WhatsApp directly
    const openedWin = window.open(waUrl, '_blank', 'noopener');
    if (!openedWin) {
      window.location.href = waUrl;
    }
  }

  async function handleCopyMessage(g: ManagedGuest) {
    const okCopy = await copyText(renderForGuest(g));
    if (okCopy) {
      setCopiedId(g.id);
      setTimeout(() => setCopiedId((p) => (p === g.id ? null : p)), 1600);
    }
  }

  function saveTemplate() {
    setTemplateErr('');
    setTemplateSaved('');
    const check = validateMessageTemplate(templateDraft);
    if (!check.ok) {
      setTemplateErr(check.error || 'Invalid message template.');
      return;
    }
    setTemplate(templateDraft);
    try {
      localStorage.setItem(storageKey, templateDraft);
    } catch {
      /* ignore */
    }
    setTemplateSaved('Message template saved.');
  }

  function downloadSampleExcel() {
    const ws = XLSX.utils.aoa_to_sheet(SAMPLE_GUESTS_ROWS);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Guests');
    XLSX.writeFile(wb, 'vikiora-sample-guests.xlsx');
  }

  function downloadSampleCsv() {
    const blob = new Blob([SAMPLE_GUESTS_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vikiora-sample-guests.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileUpload(file: File | null) {
    if (!file) return;
    setErr('');
    setOk('');
    try {
      const ext = file.name.toLowerCase();
      if (ext.endsWith('.csv') || ext.endsWith('.txt')) {
        const text = await file.text();
        setPreviewRows(parseDelimitedGuests(text, defaultCC, existingPhones));
      } else {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, defval: '' }) as string[][];
        setPreviewRows(parseGuestRows(rows, defaultCC, existingPhones));
      }
    } catch {
      setErr('Could not read that file. Please upload a valid .xlsx, .xls, or .csv file.');
    }
  }

  function handleParsePaste() {
    setErr('');
    setOk('');
    setPreviewRows(parseDelimitedGuests(pasteText, defaultCC, existingPhones));
  }

  function updatePreviewRow(idx: number, patch: Partial<ParsedGuestInput>) {
    setPreviewRows((prev) => {
      const next = prev.map((r, i) => {
        if (i !== idx) return r;
        const merged = { ...r, ...patch };
        if (patch.whatsappNumber !== undefined) {
          const norm = normalizeWhatsAppNumber(patch.whatsappNumber, defaultCC);
          merged.whatsappNumber = norm.normalized;
          merged.phoneValid = norm.valid;
        }
        return merged;
      });
      // Recompute duplicate flags across existing + preview
      const seen = new Set(existingPhones);
      return next.map((r) => {
        const isDuplicate = r.phoneValid && seen.has(r.whatsappNumber);
        if (r.phoneValid) seen.add(r.whatsappNumber);
        return { ...r, isDuplicate };
      });
    });
  }

  async function commitPreviewImport() {
    const validRows = previewRows.filter((r) => r.guestName.trim() && r.phoneValid && !r.isDuplicate);
    if (!validRows.length) {
      setErr('No valid, non-duplicate rows to save. Fix flagged numbers above first.');
      return;
    }
    setBusy(true);
    setErr('');
    setOk('');
    try {
      const res = await fetch('/api/guests', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          key: manageKey,
          consent,
          source: 'imported',
          defaultCountryCode: defaultCC,
          guests: validRows,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Could not import guests.');
      setOk(`Imported ${d.added} guests${d.skipped ? ` (${d.skipped} duplicates skipped)` : ''}.`);
      setPreviewRows([]);
      setPasteText('');
      await refreshData(true);
      setTab('send');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not import guests.');
    } finally {
      setBusy(false);
    }
  }

  async function addManualGuest(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setOk('');
    const norm = normalizeWhatsAppNumber(manualPhone, defaultCC);
    if (!norm.valid) {
      setErr('Enter a valid phone number (e.g. 9876543210 or +91 98765 43210).');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/guests', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          key: manageKey,
          consent,
          source: 'manual',
          defaultCountryCode: defaultCC,
          guests: [
            {
              guestName: manualName,
              whatsappNumber: norm.normalized,
              sideGroup: manualGroup,
              maxHeadcount: clampHeadcount(manualHeadcount, 1),
              customNote: manualNote,
            },
          ],
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Could not add guest.');
      setManualName('');
      setManualPhone('');
      setManualGroup('');
      setManualHeadcount(1);
      setManualNote('');
      setOk(`Added guest${d.skipped ? ' (already existed)' : ''}.`);
      await refreshData(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not add guest.');
    } finally {
      setBusy(false);
    }
  }

  function openManualRsvp(g: ManagedGuest) {
    setRsvpTarget(g);
    setMStatus(g.reply === 'no' ? 'not_attending' : g.reply === 'maybe' ? 'maybe' : 'attending');
    setMHeadcount(Math.max(1, g.people ?? 1));
    setMEvents(g.rsvpEvents.length ? g.rsvpEvents : eventFunctions);
    setMNote(g.note || '');
  }

  async function saveManualRsvp(e: React.FormEvent) {
    e.preventDefault();
    if (!rsvpTarget) return;
    setBusy(true);
    setErr('');
    try {
      const res = await fetch('/api/guests', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          key: manageKey,
          guestId: rsvpTarget.id,
          action: 'mark_rsvp',
          status: mStatus,
          headcount: mStatus === 'not_attending' ? 0 : mHeadcount,
          events: eventFunctions.length > 1 ? mEvents : [],
          note: mNote,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Could not mark RSVP.');
      setRsvpTarget(null);
      await refreshData(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not mark RSVP.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteGuest(guestId: string) {
    setBusy(true);
    try {
      await fetch('/api/guests', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key: manageKey, guestId }),
      });
      await refreshData(true);
    } finally {
      setBusy(false);
    }
  }

  async function approveSelfAdded(guestId: string) {
    setBusy(true);
    try {
      await fetch('/api/guests', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key: manageKey, guestId, action: 'approve_self_added' }),
      });
      await refreshData(true);
    } finally {
      setBusy(false);
    }
  }

  async function mergeSelfAdded(guestId: string) {
    const targetGuestId = mergeTargets[guestId];
    if (!targetGuestId) return;
    setBusy(true);
    try {
      await fetch('/api/guests', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key: manageKey, guestId, action: 'merge_self_added', targetGuestId }),
      });
      await refreshData(true);
    } finally {
      setBusy(false);
    }
  }

  const sentPct = summary.total > 0 ? Math.round((summary.sent / summary.total) * 100) : 0;
  const previewValidCount = previewRows.filter((r) => r.phoneValid && !r.isDuplicate).length;
  const previewInvalidCount = previewRows.filter((r) => !r.phoneValid).length;
  const previewDupCount = previewRows.filter((r) => r.isDuplicate).length;

  return (
    <div
      className={isPrep ? '' : 'panel'}
      style={
        isPrep
          ? {
              marginTop: 12,
              padding: 16,
              borderRadius: 12,
              background: '#ffffff',
              border: '1px solid rgba(184,137,58,0.4)',
            }
          : { marginTop: 18 }
      }
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div className="eyebrow">{isPrep ? 'Optional · Prepare Before Payment' : 'Personal WhatsApp Guest Manager'}</div>
          <h2 style={{ margin: '4px 0 2px', fontSize: isPrep ? 20 : undefined }}>
            {isPrep ? 'Prepare Your Guest List (Optional)' : 'Send Invitations & Track RSVPs'}
          </h2>
          <p className="muted small" style={{ margin: 0 }}>
            {isPrep
              ? 'Reuse guests from a previous invitation, upload Excel/CSV, or add manually now — or skip and upload/edit anytime after payment. Personal WhatsApp links unlock once payment completes.'
              : 'Every invite opens directly in your own WhatsApp (wa.me) — zero Business API, zero spam risk.'}
          </p>
        </div>
        {!isPrep && (
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn small" onClick={() => refreshData(false)} disabled={refreshing}>
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </button>
            <a
              className="btn small"
              href={`/api/guests/export?key=${encodeURIComponent(manageKey)}&format=xlsx`}
            >
              Export Excel
            </a>
            <a
              className="btn small"
              href={`/api/guests/export?key=${encodeURIComponent(manageKey)}&format=csv`}
            >
              Export CSV
            </a>
          </div>
        )}
      </div>

      {/* Host Dashboard Summary Counts (only after payment) */}
      {!isPrep && (
        <>
          <div className="stats" style={{ marginTop: 16 }}>
            <div className="stat"><b>{summary.total}</b><span>Total Guests</span></div>
            <div className="stat"><b>{summary.sent}</b><span>Sent</span></div>
            <div className="stat"><b>{summary.opened}</b><span>Opened</span></div>
            <div className="stat"><b>{summary.attending}</b><span>Attending ({summary.attendingHeadcount} ppl)</span></div>
            <div className="stat"><b>{summary.notAttending}</b><span>Not Attending</span></div>
            <div className="stat"><b>{summary.maybe}</b><span>Maybe</span></div>
            <div className="stat"><b>{summary.pending}</b><span>Pending</span></div>
          </div>

          {/* Per-Function Headcounts when multiple functions exist */}
          {eventFunctions.length > 1 && (
            <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="muted small"><strong>Per-function headcount:</strong></span>
              {eventFunctions.map((fn) => (
                <span key={fn} className="pill info">
                  {fn}: {summary.perFunction[fn] || 0}
                </span>
              ))}
            </div>
          )}
        </>
      )}

      {/* Main Tabs */}
      <div className="pm-tabs" role="tablist" style={{ marginTop: 16, marginBottom: 14 }}>
        <button type="button" role="tab" aria-selected={tab === 'import'} className={`pm-tab ${tab === 'import' ? 'active' : ''}`} onClick={() => setTab('import')}>
          + Import / Add Guests
        </button>
        <button type="button" role="tab" aria-selected={tab === 'send'} className={`pm-tab ${tab === 'send' ? 'active' : ''}`} onClick={() => setTab('send')}>
          {isPrep ? `Prepared Guests (${summary.total})` : `Send Invitations (${summary.sent}/${summary.total})`}
        </button>
        {!isPrep && (
          <>
            <button type="button" role="tab" aria-selected={tab === 'template'} className={`pm-tab ${tab === 'template' ? 'active' : ''}`} onClick={() => setTab('template')}>
              Message Template
            </button>
            <button type="button" role="tab" aria-selected={tab === 'self_added'} className={`pm-tab ${tab === 'self_added' ? 'active' : ''}`} onClick={() => setTab('self_added')}>
              Self-Added ({selfAdded.length})
            </button>
          </>
        )}
      </div>

      {err && <div className="notice bad" role="alert" style={{ marginBottom: 12 }}>{err}</div>}
      {ok && <div className="notice" role="status" style={{ marginBottom: 12 }}>{ok}</div>}

      {/* TAB 1: MOBILE-FIRST SEND INVITATIONS (or PREPARED GUESTS in prep mode) */}
      {tab === 'send' && (
        <div>
          {isPrep ? (
            <div className="notice" style={{ marginBottom: 14 }}>
              <strong>{summary.total} guest{summary.total === 1 ? '' : 's'} prepared.</strong> Personal WhatsApp links and 1-click Send buttons unlock automatically right after payment.
            </div>
          ) : (
            <>
              {/* Progress bar */}
              <div style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 6 }}>
                  <strong>{summary.sent} / {summary.total} sent</strong>
                  <span className="muted">{sentPct}%</span>
                </div>
                <div style={{ height: 10, borderRadius: 999, background: 'var(--bg2)', overflow: 'hidden' }}>
                  <div style={{ width: `${sentPct}%`, height: '100%', background: 'var(--accent)', transition: 'width .25s ease' }} />
                </div>
              </div>

              {/* Filter pills + search + group filter */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                {([
                  ['all', 'All'],
                  ['not_sent', 'Not sent'],
                  ['sent', 'Sent'],
                  ['opened', 'Opened'],
                  ['responded', 'Responded'],
                ] as [SendFilter, string][]).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    className={`btn small ${filter === k ? 'primary' : ''}`}
                    onClick={() => setFilter(k)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <input
              type="search"
              placeholder="Search guest name or phone…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ flex: '1 1 200px', minHeight: 42 }}
            />
            {groups.length > 0 && (
              <select
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                style={{ flex: '0 1 180px', minHeight: 42 }}
              >
                <option value="all">All groups</option>
                {groups.map((grp) => (
                  <option key={grp} value={grp}>{grp}</option>
                ))}
              </select>
            )}
          </div>

          {filteredGuests.length === 0 ? (
            <div className="muted small" style={{ padding: '18px 0' }}>
              {guests.length === 0
                ? 'No guests added yet. Open the "+ Import / Add Guests" tab to upload Excel/CSV or add guests.'
                : 'No guests match the selected filter.'}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {filteredGuests.map((g) => {
                const isNext = highlightedId === g.id;
                return (
                  <div
                    key={g.id}
                    id={`guest-row-${g.id}`}
                    style={{
                      border: isNext ? '2px solid var(--accent)' : '1px solid var(--line)',
                      background: isNext ? 'rgba(125, 31, 61, 0.06)' : 'var(--bg)',
                      borderRadius: 14,
                      padding: '12px 14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ flex: '1 1 220px', minWidth: 200 }}>
                      <div style={{ fontWeight: 600, fontSize: 16 }}>
                        {g.name}
                        {isNext && <span className="pill info" style={{ marginLeft: 8 }}>Next to send</span>}
                      </div>
                      <div className="muted small" style={{ marginTop: 2 }}>
                        {g.phone ? formatPhoneDisplay(g.phone) : 'No phone'}
                        {g.relationship ? ` · ${g.relationship}` : ''}
                        {` · Max ${g.maxHeadcount}`}
                      </div>
                      {!isPrep && (
                        <div style={{ marginTop: 6 }}>
                          <StatusBadge guest={g} />
                        </div>
                      )}
                    </div>

                    <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      {isPrep ? (
                        <>
                          <span className="pill warn">Unlocks after payment</span>
                          <button
                            type="button"
                            className="btn small"
                            onClick={() => deleteGuest(g.id)}
                          >
                            Remove
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className={`btn ${g.sentAt ? '' : 'primary'}`}
                            style={{ minHeight: 44, minWidth: 112, fontWeight: 600 }}
                            disabled={!g.phone}
                            title={g.phone ? 'Open WhatsApp with personalized invite' : 'Add a phone number first'}
                            onClick={() => handleSendClick(g)}
                          >
                            {g.sentAt ? 'Resend' : 'Send'}
                          </button>
                          <button
                            type="button"
                            className="btn small"
                            style={{ minHeight: 44 }}
                            onClick={() => handleCopyMessage(g)}
                          >
                            {copiedId === g.id ? 'Copied!' : 'Copy msg'}
                          </button>
                          <button
                            type="button"
                            className="btn small"
                            style={{ minHeight: 44 }}
                            onClick={() => openManualRsvp(g)}
                          >
                            Mark RSVP
                          </button>
                          <button
                            type="button"
                            className="btn small"
                            style={{ minHeight: 44 }}
                            onClick={() => deleteGuest(g.id)}
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: IMPORT / ADD GUESTS */}
      {tab === 'import' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className={`btn small ${importMode === 'saved' ? 'primary' : ''}`} onClick={() => setImportMode('saved')}>
                Saved / Previous Guests {savedContacts.length > 0 ? `(${savedContacts.length})` : ''}
              </button>
              <button type="button" className={`btn small ${importMode === 'file' ? 'primary' : ''}`} onClick={() => setImportMode('file')}>
                Excel / CSV Upload
              </button>
              <button type="button" className={`btn small ${importMode === 'paste' ? 'primary' : ''}`} onClick={() => setImportMode('paste')}>
                Paste from Sheets
              </button>
              <button type="button" className={`btn small ${importMode === 'manual' ? 'primary' : ''}`} onClick={() => setImportMode('manual')}>
                Add One Guest
              </button>
            </div>
            <div className="row" style={{ gap: 8, alignItems: 'center' }}>
              <label htmlFor="default-cc" className="small muted">Default Country Code:</label>
              <input
                id="default-cc"
                type="text"
                value={defaultCC}
                onChange={(e) => setDefaultCC(e.target.value.replace(/\D/g, '').slice(0, 3))}
                style={{ width: 64 }}
              />
            </div>
          </div>

          {importMode === 'saved' && (
            <div style={{ display: 'grid', gap: 12 }}>
              {!savedLoaded ? (
                <p className="muted small" style={{ margin: 0 }}>Loading your saved guest list…</p>
              ) : savedContacts.length === 0 ? (
                <div className="muted small" style={{ padding: '10px 0' }}>
                  No saved guests yet from previous invitations. Upload an Excel/CSV, paste a list, or add a guest manually — we&apos;ll automatically save them to your Guest Book so you can reuse or modify them on your next invitation!
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <input
                      type="search"
                      placeholder="Search saved guests by name, phone, or group…"
                      value={savedSearch}
                      onChange={(e) => setSavedSearch(e.target.value)}
                      style={{ flex: '1 1 220px' }}
                    />
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn small"
                        onClick={() => {
                          const all: Record<string, boolean> = {};
                          for (const c of savedContacts) all[c.id] = true;
                          setSelectedSavedIds(all);
                        }}
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        className="btn small"
                        onClick={() => setSelectedSavedIds({})}
                      >
                        Clear
                      </button>
                      <button
                        type="button"
                        className="btn primary small"
                        disabled={selectedSavedCount === 0}
                        onClick={loadSelectedSavedIntoPreview}
                      >
                        Load {selectedSavedCount} Guest{selectedSavedCount === 1 ? '' : 's'} to Review / Edit →
                      </button>
                    </div>
                  </div>
                  <div style={{ maxHeight: 240, overflowY: 'auto', border: '1px solid var(--line)', borderRadius: 10, padding: 8, display: 'grid', gap: 6 }}>
                    {filteredSavedContacts.map((c) => (
                      <label
                        key={c.id}
                        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 8px', borderRadius: 8, background: selectedSavedIds[c.id] ? '#fdf9ee' : 'transparent', cursor: 'pointer' }}
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(selectedSavedIds[c.id])}
                          onChange={(e) => setSelectedSavedIds((prev) => ({ ...prev, [c.id]: e.target.checked }))}
                          style={{ width: 'auto' }}
                        />
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <strong>{c.guestName}</strong>{' '}
                          <span className="muted small">
                            {formatPhoneDisplay(c.whatsappNumber)}
                            {c.defaultGroup ? ` · ${c.defaultGroup}` : ''}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {importMode === 'file' && (
            <div style={{ display: 'grid', gap: 12 }}>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn small" onClick={downloadSampleExcel}>
                  Download Sample Excel (.xlsx)
                </button>
                <button type="button" className="btn small" onClick={downloadSampleCsv}>
                  Download Sample CSV (.csv)
                </button>
              </div>
              <div className="field">
                <label htmlFor="guest-file">Upload .xlsx, .xls, or .csv (Columns: Name, Phone, Group/Side, Headcount Allowed)</label>
                <input
                  id="guest-file"
                  type="file"
                  accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={(e) => handleFileUpload(e.target.files?.[0] ?? null)}
                />
              </div>
            </div>
          )}

          {importMode === 'paste' && (
            <div style={{ display: 'grid', gap: 10 }}>
              <textarea
                rows={5}
                placeholder={'Name, Phone, Group/Side, Headcount Allowed\nRajesh Sharma, 9876543210, Groom Side, 4'}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
              />
              <div>
                <button type="button" className="btn" onClick={handleParsePaste}>
                  Preview Rows
                </button>
              </div>
            </div>
          )}

          {importMode === 'manual' && (
            <form onSubmit={addManualGuest} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, alignItems: 'end' }}>
              <div className="field" style={{ margin: 0 }}>
                <label htmlFor="mg-name">Name *</label>
                <input id="mg-name" type="text" required placeholder="Rajesh Sharma" value={manualName} onChange={(e) => setManualName(e.target.value)} />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label htmlFor="mg-phone">Phone *</label>
                <input id="mg-phone" type="tel" required placeholder="9876543210" value={manualPhone} onChange={(e) => setManualPhone(e.target.value)} />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label htmlFor="mg-group">Group / Side</label>
                <input id="mg-group" type="text" list="vk-groups" placeholder="Groom Side" value={manualGroup} onChange={(e) => setManualGroup(e.target.value)} />
                <datalist id="vk-groups">
                  {DEFAULT_GROUPS.map((g) => <option key={g} value={g} />)}
                </datalist>
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label htmlFor="mg-hc">Headcount Allowed</label>
                <input id="mg-hc" type="number" min={1} max={20} value={manualHeadcount} onChange={(e) => setManualHeadcount(Number(e.target.value))} />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label htmlFor="mg-note">Note (optional)</label>
                <input id="mg-note" type="text" placeholder="VIP / Hotel room" value={manualNote} onChange={(e) => setManualNote(e.target.value)} />
              </div>
              <div>
                <button type="submit" className="btn primary" disabled={busy || !consent} style={{ width: '100%' }}>
                  {busy ? 'Adding…' : '+ Add Guest'}
                </button>
              </div>
            </form>
          )}

          {/* Pre-save validation preview */}
          {previewRows.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                <div>
                  <strong>Import Preview:</strong>{' '}
                  <span className="pill ok">{previewValidCount} ready</span>{' '}
                  {previewInvalidCount > 0 && <span className="pill no">{previewInvalidCount} invalid phone</span>}{' '}
                  {previewDupCount > 0 && <span className="pill warn">{previewDupCount} duplicate</span>}
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <button type="button" className="btn small" onClick={() => setPreviewRows([])}>Clear</button>
                  <button type="button" className="btn primary" disabled={busy || !consent || previewValidCount === 0} onClick={commitPreviewImport}>
                    {busy ? 'Saving…' : `Save ${previewValidCount} Valid Guests`}
                  </button>
                </div>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Phone (E.164 digits)</th>
                      <th>Group</th>
                      <th>Max Guests</th>
                      <th>Validation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((r, i) => (
                      <tr key={i}>
                        <td>
                          <input
                            type="text"
                            value={r.guestName}
                            onChange={(e) => updatePreviewRow(i, { guestName: e.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            value={r.whatsappNumber}
                            onChange={(e) => updatePreviewRow(i, { whatsappNumber: e.target.value })}
                          />
                        </td>
                        <td>{r.sideGroup || '—'}</td>
                        <td>{r.maxHeadcount}</td>
                        <td>
                          {!r.phoneValid ? (
                            <span className="pill no">Invalid phone</span>
                          ) : r.isDuplicate ? (
                            <span className="pill warn">Duplicate</span>
                          ) : (
                            <span className="pill ok">Valid</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14, fontSize: 13.5 }}>
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>I confirm I have permission to send wedding/event invitations to these guests.</span>
          </label>
        </div>
      )}

      {/* TAB 3: MESSAGE TEMPLATE */}
      {tab === 'template' && (
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="muted small">Insert placeholder:</span>
            {WHATSAPP_VARIABLES.map((v) => (
              <button
                key={v}
                type="button"
                className="btn small"
                onClick={() => setTemplateDraft((t) => `${t}${t.endsWith(' ') || t.endsWith('\n') ? '' : ' '}${v}`)}
              >
                {v}
              </button>
            ))}
          </div>

          <textarea
            rows={5}
            value={templateDraft}
            onChange={(e) => setTemplateDraft(e.target.value)}
            placeholder="Supports English, Kannada, Hindi, and emojis…"
          />

          {templateErr && <div className="notice bad">{templateErr}</div>}
          {templateSaved && <div className="notice">{templateSaved}</div>}

          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn primary" onClick={saveTemplate}>
              Save Template
            </button>
            <button
              type="button"
              className="btn small"
              onClick={() => {
                setTemplateDraft(DEFAULT_WHATSAPP_TEMPLATE);
                setTemplateErr('');
              }}
            >
              Reset to Default
            </button>
          </div>

          <div className="panel" style={{ background: 'var(--bg2)', marginTop: 6 }}>
            <div className="eyebrow">Live WhatsApp Preview</div>
            <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', margin: '6px 0 0', fontSize: 14 }}>
              {renderWhatsAppMessage(templateDraft, {
                guestName: guests[0]?.name || 'Rajesh Sharma',
                hostNames,
                eventTitle,
                eventDate: eventDate || '12 December 2026',
                customNote: guests[0]?.customNote || '',
                inviteLink: buildTokenInviteUrl(siteOrigin, guests[0]?.code || 'aB3xK9pQ2m'),
              })}
            </pre>
          </div>
        </div>
      )}

      {/* TAB 4: SELF-ADDED GUESTS (FORWARDED INVITES) */}
      {tab === 'self_added' && (
        <div>
          <p className="muted small" style={{ marginTop: 0 }}>
            Guests who received a forwarded link and tapped &ldquo;Not [Name]? Tap here&rdquo; appear here separately so original RSVPs are never overwritten.
          </p>
          {selfAdded.length === 0 ? (
            <p className="muted small">No self-added guests yet.</p>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {selfAdded.map((s) => (
                <div
                  key={s.id}
                  style={{
                    border: '1px solid var(--line)',
                    borderRadius: 12,
                    padding: '12px 14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <strong>{s.name}</strong>
                    <div className="muted small">{s.phone ? formatPhoneDisplay(s.phone) : 'No phone'}</div>
                    <div style={{ marginTop: 6 }}><StatusBadge guest={s} /></div>
                  </div>
                  <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <button type="button" className="btn small primary" disabled={busy} onClick={() => approveSelfAdded(s.id)}>
                      Approve
                    </button>
                    {guests.length > 0 && (
                      <>
                        <select
                          value={mergeTargets[s.id] || ''}
                          onChange={(e) => setMergeTargets((p) => ({ ...p, [s.id]: e.target.value }))}
                          style={{ maxWidth: 180 }}
                        >
                          <option value="">Merge into…</option>
                          {guests.map((g) => (
                            <option key={g.id} value={g.id}>{g.name}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="btn small"
                          disabled={busy || !mergeTargets[s.id]}
                          onClick={() => mergeSelfAdded(s.id)}
                        >
                          Merge
                        </button>
                      </>
                    )}
                    <button type="button" className="btn small" disabled={busy} onClick={() => deleteGuest(s.id)}>
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MANUAL RSVP MODAL (for guests who replied directly in WhatsApp) */}
      {rsvpTarget && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15,10,16,.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 60,
          }}
        >
          <div className="panel" style={{ maxWidth: 440, width: '100%' }}>
            <div className="eyebrow">Mark RSVP Manually</div>
            <h3 style={{ margin: '4px 0 10px' }}>{rsvpTarget.name}</h3>
            <form onSubmit={saveManualRsvp}>
              <div className="field">
                <label>Status</label>
                <div className="row" style={{ gap: 8 }}>
                  {(['attending', 'maybe', 'not_attending'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`btn small ${mStatus === st ? 'primary' : ''}`}
                      onClick={() => setMStatus(st)}
                    >
                      {st === 'attending' ? 'Attending' : st === 'maybe' ? 'Maybe' : 'Not attending'}
                    </button>
                  ))}
                </div>
              </div>
              {mStatus !== 'not_attending' && (
                <div className="field">
                  <label htmlFor="mr-hc">Headcount</label>
                  <input
                    id="mr-hc"
                    type="number"
                    min={1}
                    max={20}
                    value={mHeadcount}
                    onChange={(e) => setMHeadcount(Number(e.target.value))}
                  />
                </div>
              )}
              {mStatus !== 'not_attending' && eventFunctions.length > 1 && (
                <div className="field">
                  <label>Functions</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                    {eventFunctions.map((fn) => (
                      <label key={fn} style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 400 }}>
                        <input
                          type="checkbox"
                          checked={mEvents.includes(fn)}
                          onChange={() =>
                            setMEvents((prev) =>
                              prev.includes(fn) ? prev.filter((x) => x !== fn) : [...prev, fn],
                            )
                          }
                        />
                        <span>{fn}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <div className="field">
                <label htmlFor="mr-note">Note (optional)</label>
                <input id="mr-note" type="text" value={mNote} onChange={(e) => setMNote(e.target.value)} />
              </div>
              <div className="row" style={{ gap: 8, marginTop: 14 }}>
                <button type="submit" className="btn primary" disabled={busy} style={{ flex: 1 }}>
                  {busy ? 'Saving…' : 'Save RSVP'}
                </button>
                <button type="button" className="btn" onClick={() => setRsvpTarget(null)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
