'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import TemplateRenderer, { type TrackInfo } from './TemplateRenderer';
import CelebrationConcluded from './CelebrationConcluded';
import PersonalizeLocaleSection from './PersonalizeLocaleSection';
import PhotoManager, { type MediaItem, type SceneAssignment } from './PhotoManager';
import { useLocale } from './LocaleProvider';
import { OCCASIONS, isCoupleOccasion, type TemplateMeta } from '@/lib/occasions';
import { PHOTO_CATEGORY_MAP, getTemplatePhotoProfile } from '@/lib/photo-config';
import {
  ADDON_CATALOG,
  INCLUDED_TEMPLATE_PHOTOS,
  calculateInvitationTotal,
  effectivePhotoLimit,
  normalizePlanId,
  resolveStoragePlanId,
} from '@/lib/plans';
import {
  buildEventTitle,
  computeExpiresAt,
  formatExpiryDate,
  resolveLastEventDate,
  validateRescheduleWindow,
} from '@/lib/expiry';
import { loadInviteDraft, mergeDraftIntoConfig, saveInviteDraft } from '@/lib/draft-cache';
import type { InviteAddons, InviteConfig, PlanId } from '@/lib/types';

function blank(tpl: TemplateMeta): InviteConfig {
  const o = tpl.occasion;
  const couple = isCoupleOccasion(o);
  const defaultNames =
    o === 'wedding' ? ['Aarav', 'Ananya']
    : o === 'engagement' ? ['Rohan', 'Meera']
    : o === 'anniversary' ? ['Rajesh', 'Sunita']
    : o === 'birthday' ? ['Kabir']
    : o === 'housewarming' ? ['The Sharma Family']
    : ['Vikram & Family'];
  const defaultEvent =
    o === 'wedding' ? 'The Wedding'
    : o === 'engagement' ? 'Ring Ceremony'
    : o === 'birthday' ? 'Birthday Party'
    : o === 'anniversary' ? 'Anniversary Dinner'
    : o === 'housewarming' ? 'Griha Pravesh Pooja'
    : 'Celebration';
  const defaultVenue =
    o === 'birthday'
      ? { name: 'Little Stars Play Hall', address: 'Indiranagar, Bengaluru', mapQuery: 'Indiranagar Bengaluru' }
      : o === 'housewarming'
        ? { name: 'Shanti Niwas, Villa 14', address: 'Whitefield, Bengaluru', mapQuery: 'Whitefield Bengaluru' }
        : { name: 'Raj Vilas Palace', address: 'Amer Road, Jaipur', mapQuery: 'Raj Vilas Palace Jaipur' };
  return {
    occasion: o,
    template: tpl.id,
    language: 'en',
    names: couple ? defaultNames.slice(0, 2) : defaultNames.slice(0, 1),
    parents: o === 'wedding' ? ['Mr. Ashok & Mrs. Kavita Sharma', 'Mr. Vikram & Mrs. Meera Mehta'] : undefined,
    age: o === 'birthday' ? 5 : undefined,
    hostLine: '',
    dateTime: '2027-02-12T19:30',
    venue: defaultVenue,
    events: [{ name: defaultEvent, when: 'Fri, 12 Feb, 7:30 PM', where: defaultVenue.name, dressCode: 'Festive Traditional' }],
    photos: [],
    video: null,
    music: null,
    closingLine: 'With love & blessings',
    hashtag: '',
  };
}

const toLocalInput = (iso: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 16); // India time
};

async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas');
    cv.width = Math.round(bmp.width * scale); cv.height = Math.round(bmp.height * scale);
    cv.getContext('2d')!.drawImage(bmp, 0, 0, cv.width, cv.height);
    const blob: Blob | null = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.85));
    if (blob) return blob;
  } catch { /* fall back to the original file */ }
  return file;
}

type Saved = { key: string; slug: string; title: string };

type CreateFormProps = {
  initialTemplate: string;
  initialPlan?: PlanId;
  editKey?: string;
  tracks: TrackInfo[];
  pricingEnabled?: boolean;
  templates: TemplateMeta[];
  templateHtmlById: Record<string, string>;
  initialOwnerName?: string;
  initialOwnerPhone?: string;
};

const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export default function CreateForm({
  initialTemplate,
  initialPlan = 'free',
  editKey,
  tracks,
  templates,
  templateHtmlById,
  initialOwnerName = '',
  initialOwnerPhone = '',
}: CreateFormProps) {
  const router = useRouter();
  const { country: globalCountry, language: globalLanguage, contract: globalContract } = useLocale();
  const findTpl = (id: string) => templates.find((t) => t.id === id);
  const startTpl = findTpl(initialTemplate) ?? templates[0];
  const [cfg, setCfg] = useState<InviteConfig>(() => blank(startTpl));
  const [plan, setPlan] = useState<PlanId>(initialPlan);
  const [ownerName, setOwnerName] = useState(initialOwnerName);
  const [ownerPhone, setOwnerPhone] = useState(initialOwnerPhone);
  const [loading, setLoading] = useState(!!editKey);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(0);
  const [videoMsg, setVideoMsg] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [originalPublishedDate, setOriginalPublishedDate] = useState<string | null>(null);
  const [simulatedExpired, setSimulatedExpired] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [simMsg, setSimMsg] = useState('');
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [draftUid] = useState(() => `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`);
  const [draftMedia, setDraftMedia] = useState<MediaItem[]>([]);
  const [draftAssignments, setDraftAssignments] = useState<SceneAssignment[]>([]);
  const tpl = findTpl(cfg.template) ?? startTpl;
  const photoProfile = getTemplatePhotoProfile(cfg.template, cfg.occasion);
  const addons: InviteAddons = cfg.addons ?? {};
  const maxPhotos = effectivePhotoLimit(addons);
  const totals = calculateInvitationTotal({ templatePriceInr: tpl.priceInr, addons });
  const effectiveStoragePlan = resolveStoragePlanId(addons);
  const validityLabel = addons.extraPhotos || addons.videoBundle ? 'Event Date + 60 days' : 'Event Date + 30 days';

  const lastEventDate = resolveLastEventDate(cfg);
  const liveExpiresAt = computeExpiresAt({ planId: effectiveStoragePlan, lastEventDate });
  const liveExpiresLabel = formatExpiryDate(liveExpiresAt);
  const rescheduleCheck = validateRescheduleWindow(originalPublishedDate, lastEventDate);

  const toggleAddon = (key: 'extraPhotos' | 'guestList' | 'videoBundle') => {
    setCfg((c) => ({
      ...c,
      addons: {
        ...(c.addons ?? {}),
        [key]: !c.addons?.[key],
      },
    }));
  };

  const [draftHydrated, setDraftHydrated] = useState(Boolean(editKey));

  useEffect(() => {
    try {
      setSaved(JSON.parse(localStorage.getItem('my-invitations') || '[]'));
    } catch { /* storage blocked */ }
  }, []);

  // Auto-fill from session cache when creating a new invite (or switching occasion)
  useEffect(() => {
    if (editKey) return;
    const cached = loadInviteDraft(startTpl.occasion);
    if (cached) {
      setCfg((prev) => mergeDraftIntoConfig(prev, cached));
      if (cached.ownerName && !initialOwnerName) setOwnerName(cached.ownerName);
      if (cached.ownerPhone && !initialOwnerPhone) setOwnerPhone(cached.ownerPhone);
    }
    setDraftHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editKey, startTpl.occasion]);

  // Continuously save user inputs to session cache so switching templates or viewing demos auto-fills
  useEffect(() => {
    if (editKey || !draftHydrated) return;
    saveInviteDraft(cfg.occasion, {
      names: cfg.names,
      parents: cfg.parents,
      age: cfg.age,
      hostLine: cfg.hostLine,
      dateTime: cfg.dateTime,
      venue: cfg.venue,
      events: cfg.events,
      closingLine: cfg.closingLine,
      hashtag: cfg.hashtag,
      music: cfg.music,
      ownerName,
      ownerPhone,
    });
  }, [
    editKey,
    draftHydrated,
    cfg.occasion,
    cfg.names,
    cfg.parents,
    cfg.age,
    cfg.hostLine,
    cfg.dateTime,
    cfg.venue,
    cfg.events,
    cfg.closingLine,
    cfg.hashtag,
    cfg.music,
    ownerName,
    ownerPhone,
  ]);

  // Keep new invitations synced with global Country & Language selector without resetting template or form fields
  useEffect(() => {
    if (editKey) return;
    setCfg((prev) => {
      if (
        prev.language === globalLanguage &&
        prev.country === globalCountry &&
        prev.locale === globalContract.locale
      ) {
        return prev;
      }
      return {
        ...prev,
        language: globalLanguage,
        country: globalCountry,
        locale: globalContract.locale,
      };
    });
  }, [editKey, globalCountry, globalLanguage, globalContract.locale]);

  useEffect(() => {
    if (!editKey) return;
    fetch(`/api/invitations/${editKey}`).then(async (r) => {
      if (!r.ok) throw new Error('Could not find this invitation.');
      const d = await r.json();
      setCfg({ ...d.config, dateTime: d.config.dateTime });
      setPlan(normalizePlanId(d.plan));
      setOriginalPublishedDate(d.originalPublishedEventDate || null);
      if (d.status === 'EXPIRED') setSimulatedExpired(true);
      setOwnerName(d.ownerName || ''); setOwnerPhone(d.ownerPhone || '');
    }).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [editKey]);

  const set = <K extends keyof InviteConfig>(k: K, v: InviteConfig[K]) => setCfg((c) => ({ ...c, [k]: v }));
  const setName = (i: number, v: string) => setCfg((c) => ({ ...c, names: c.names.map((n, j) => (j === i ? v : n)) }));
  const setParent = (i: number, v: string) => setCfg((c) => ({ ...c, parents: (c.parents ?? ['', '']).map((n, j) => (j === i ? v : n)) }));
  const setEvent = (i: number, k: 'name' | 'when' | 'where' | 'dressCode', v: string) =>
    setCfg((c) => ({ ...c, events: c.events.map((e, j) => (j === i ? { ...e, [k]: v } : e)) }));

  const changeTemplate = (id: string) => {
    const next = findTpl(id);
    if (!next) return;
    setReplayKey(0);
    if (next.occasion === cfg.occasion) { set('template', id); return; }
    const cached = loadInviteDraft(next.occasion);
    setCfg(mergeDraftIntoConfig({ ...blank(next), language: cfg.language }, cached));
  };

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setError('');
    const room = maxPhotos - cfg.photos.length;
    if (room <= 0) {
      setError(
        addons.extraPhotos
          ? `Photo limit reached (${maxPhotos}/${maxPhotos}).`
          : `Included photo limit reached (${maxPhotos}/${maxPhotos}). Enable the +20 Extra Photos add-on (₹${ADDON_CATALOG.extraPhotos.price}) below for up to ${ADDON_CATALOG.extraPhotos.totalPhotos} photos.`,
      );
      return;
    }
    const list = Array.from(files).slice(0, room);
    setUploading((n) => n + list.length);
    for (const f of list) {
      try {
        const blob = await shrink(f);
        const fd = new FormData();
        fd.append('file', blob, 'photo.jpg');
        if (editKey) fd.append('key', editKey);
        const r = await fetch('/api/upload', { method: 'POST', body: fd });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'Upload failed.');
        setCfg((c) => ({ ...c, photos: [...c.photos, d.url].slice(0, maxPhotos) }));
      } catch (e) { setError(e instanceof Error ? e.message : 'Upload failed.'); }
      setUploading((n) => n - 1);
    }
  }

  async function addVideo(file: File | undefined) {
    if (!file) return;
    const isMp4 = file.type === 'video/mp4' || /\.mp4$/i.test(file.name);
    if (!isMp4) {
      setVideoMsg('Please choose an .mp4 video file.');
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setVideoMsg('Video exceeds the 50 MB limit. Please compress or trim it first.');
      return;
    }
    if (!editKey) {
      // Allow immediate local preview in the sandboxed iframe before first save
      const localUrl = URL.createObjectURL(file);
      set('video', localUrl);
      setVideoMsg('MP4 video ready in live preview. Save your invitation, then re-attach from Edit to store on S3.');
      return;
    }
    setVideoMsg('Uploading MP4 video…');
    try {
      const r = await fetch('/api/video', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: editKey, contentType: 'video/mp4', size: file.size }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Could not start the upload.');
      const put = await fetch(d.uploadUrl, { method: 'PUT', headers: { 'content-type': 'video/mp4' }, body: file });
      if (!put.ok) throw new Error('Upload failed.');
      set('video', d.fileUrl);
      setVideoMsg('MP4 video uploaded. Save to keep it.');
    } catch (e) { setVideoMsg(e instanceof Error ? e.message : 'Upload failed.'); }
  }

  async function simulateExpiry() {
    setSimulating(true);
    setSimMsg('');
    try {
      const r = await fetch('/api/dev/simulate-expiry', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(editKey ? { key: editKey } : {}),
      });
      const d = await r.json().catch(() => ({}));
      setSimulatedExpired((prev) => (editKey ? true : !prev));
      if (editKey && d.slug) {
        setSimMsg(`Invitation expired & purged (${d.expired ?? 1} cleaned). Open /invite/${d.slug} to verify.`);
      } else {
        setSimMsg(`Cleanup ran (${d.expired ?? 0} expired in DB). Previewing Celebration Concluded screen.`);
      }
    } catch {
      setSimulatedExpired((prev) => !prev);
      setSimMsg('Previewing Celebration Concluded screen.');
    }
    setSimulating(false);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!rescheduleCheck.ok) {
      setError(rescheduleCheck.error);
      return;
    }
    setError(''); setSaving(true);
    try {
      const payload = editKey
        ? { config: cfg, ownerName, ownerPhone }
        : { config: cfg, ownerName, ownerPhone, draftMedia, draftAssignments };
      const body = JSON.stringify(payload);
      const res = await fetch(editKey ? `/api/invitations/${editKey}` : '/api/invitations', { method: editKey ? 'PUT' : 'POST', headers: { 'content-type': 'application/json' }, body });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Could not save.');
      const key = editKey || d.manageKey;
      const slug = editKey ? '' : d.slug;
      try {
        const list: Saved[] = JSON.parse(localStorage.getItem('my-invitations') || '[]').filter((x: Saved) => x.key !== key);
        list.unshift({ key, slug, title: cfg.names.filter(Boolean).join(' & ') });
        localStorage.setItem('my-invitations', JSON.stringify(list.slice(0, 20)));
      } catch { /* storage blocked */ }
      router.push(`/manage/${key}${editKey ? '' : '?new=1'}`);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save.'); setSaving(false); }
  }

  const frame = (
    <>
      <div className="notice" style={{ marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span>
          <strong>Free Live Preview</strong> · {tpl.name} is <b>₹{tpl.priceInr}</b> one-time ({tpl.includedPhotos} photos included)
        </span>
      </div>
      <div className="frame"><div className="frame-scroll" style={{ overflow: simulatedExpired ? 'auto' : 'hidden' }}>
        {simulatedExpired ? (
          <CelebrationConcluded eventTitle={buildEventTitle(cfg)} />
        ) : (
          <TemplateRenderer
            rawHtml={templateHtmlById[tpl.id] || ''}
            config={cfg}
            plan={effectiveStoragePlan}
            slug="preview"
            guest={null}
            mode="preview"
            tracks={tracks}
            replayKey={replayKey}
            expiresAt={liveExpiresAt.toISOString()}
          />
        )}
      </div></div>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
        <span className="frame-note" style={{ margin: 0 }}>
          {simulatedExpired ? 'Showing Expired View.' : 'Customize freely — pay once only when ready.'}
        </span>
        {simulatedExpired ? (
          <button type="button" className="btn small" onClick={() => setSimulatedExpired(false)}>Back to Active Preview</button>
        ) : (
          <button type="button" className="btn small" onClick={() => setReplayKey((k) => k + 1)}>Replay opening</button>
        )}
      </div>
    </>
  );

  if (loading) return <p>Loading your invitation…</p>;
  const isBirthday = cfg.occasion === 'birthday';
  const isWedding = cfg.occasion === 'wedding';
  const isCouple = isCoupleOccasion(cfg.occasion);

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ margin: 0 }}>{editKey ? 'Edit invitation' : 'Customize your invitation'}</h1>
          <p className="muted small" style={{ margin: '4px 0 0' }}>
            Free live preview &amp; customization before payment · Selected design: <strong>{tpl.name} (₹{tpl.priceInr} one-time)</strong>
          </p>
        </div>
        <span className="pill ok" style={{ fontWeight: 700, fontSize: 14 }}>
          Total: ₹{totals.total} One-Time
        </span>
      </div>

      {/* Privacy-First Expiry Badge */}
      <div className="expiry-badge" data-expires-at={liveExpiresAt.toISOString()} style={{ marginTop: 14 }}>
        <span>🛡️ <b>Privacy-First Active Until:</b> {liveExpiresLabel}</span>
        <span className="muted small">({validityLabel} · auto-purges S3 media &amp; guest PII)</span>
        <button
          type="button"
          className="btn small"
          disabled={simulating}
          onClick={simulateExpiry}
          style={{ marginLeft: 'auto' }}
          title="Run cleanup worker and simulate expired view"
        >
          {simulating ? 'Running…' : simulatedExpired ? 'Exit Expired Preview' : 'Simulate Expiry'}
        </button>
      </div>
      {simMsg && <div className="notice" style={{ marginTop: 10 }}>{simMsg}</div>}
      {!rescheduleCheck.ok && (
        <div className="notice bad" role="alert" style={{ marginTop: 10 }}>
          {rescheduleCheck.error}
        </div>
      )}
      {!editKey && saved.length > 0 && (
        <div className="notice" style={{ marginBottom: 16 }}>
          Your invitations on this phone:{' '}
          {saved.map((s) => (<a key={s.key} href={`/manage/${s.key}`} style={{ marginRight: 12 }}>{s.title || 'Invitation'}</a>))}
        </div>
      )}
      <div className="create">
        <form onSubmit={save} noValidate>
          <div className="panel" style={{ marginTop: 0 }}>
            <h3>Template &amp; Region</h3>
            <div className="field">
              <label htmlFor="tpl">Template</label>
              <select id="tpl" value={cfg.template} onChange={(e) => changeTemplate(e.target.value)}>
                {OCCASIONS.map((o) => {
                  const list = templates.filter((t) => t.occasion === o.id);
                  if (!list.length) return null;
                  return (
                    <optgroup key={o.id} label={o.label}>
                      {list.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} — ₹{t.priceInr} ({t.includedPhotos} photos included)
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
              {!editKey && <span className="hint">Changing language or country preserves your template and entered details.</span>}
            </div>
            <div style={{ marginTop: 14 }}>
              <PersonalizeLocaleSection
                compact
                onLocaleChange={(next) =>
                  setCfg((prev) => ({
                    ...prev,
                    country: next.country,
                    language: next.language,
                    locale: next.locale,
                  }))
                }
              />
            </div>
          </div>

          <div className="panel">
            <h3>{isCouple ? 'The couple' : cfg.occasion === 'housewarming' ? 'Host / Family' : 'Who is celebrating'}</h3>
            <div className="two">
              <div className="field"><label htmlFor="n0">{isWedding ? 'Groom' : isCouple ? 'First name' : cfg.occasion === 'housewarming' ? 'Family or Host name' : 'Name'}</label>
                <input id="n0" type="text" value={cfg.names[0] ?? ''} onChange={(e) => setName(0, e.target.value)} maxLength={60} autoComplete="off" /></div>
              {isCouple && (
                <div className="field"><label htmlFor="n1">{isWedding ? 'Bride' : 'Second name'}</label>
                  <input id="n1" type="text" value={cfg.names[1] ?? ''} onChange={(e) => setName(1, e.target.value)} maxLength={60} autoComplete="off" /></div>
              )}
              {isBirthday && (
                <div className="field"><label htmlFor="age">Turning</label>
                  <input id="age" type="number" min={1} max={120} value={cfg.age ?? ''} onChange={(e) => set('age', e.target.value ? Number(e.target.value) : undefined)} /></div>
              )}
            </div>
            {isWedding && (
              <div className="two">
                <div className="field"><label htmlFor="p0">Groom&apos;s parents</label>
                  <input id="p0" type="text" value={cfg.parents?.[0] ?? ''} onChange={(e) => setParent(0, e.target.value)} placeholder="Mr. … & Mrs. …" maxLength={120} /></div>
                <div className="field"><label htmlFor="p1">Bride&apos;s parents</label>
                  <input id="p1" type="text" value={cfg.parents?.[1] ?? ''} onChange={(e) => setParent(1, e.target.value)} placeholder="Mr. … & Mrs. …" maxLength={120} /></div>
              </div>
            )}
            <div className="field"><label htmlFor="host">Invitation line <span className="hint">(optional)</span></label>
              <input id="host" type="text" value={cfg.hostLine ?? ''} onChange={(e) => set('hostLine', e.target.value)} maxLength={200} placeholder="Leave empty to use our wording" /></div>
          </div>

          <div className="panel">
            <h3>Date and venue</h3>
            <div className="field"><label htmlFor="dt">Main date and time <span className="hint">(India time)</span></label>
              <input id="dt" type="datetime-local" value={toLocalInput(cfg.dateTime)} onChange={(e) => set('dateTime', e.target.value)} /></div>
            <div className="field"><label htmlFor="vn">Venue name</label>
              <input id="vn" type="text" value={cfg.venue.name} onChange={(e) => set('venue', { ...cfg.venue, name: e.target.value })} maxLength={160} /></div>
            <div className="field"><label htmlFor="va">Address</label>
              <input id="va" type="text" value={cfg.venue.address} onChange={(e) => set('venue', { ...cfg.venue, address: e.target.value })} maxLength={300} /></div>
            <div className="field"><label htmlFor="vm">Search words for the map <span className="hint">(optional)</span></label>
              <input id="vm" type="text" value={cfg.venue.mapQuery ?? ''} onChange={(e) => set('venue', { ...cfg.venue, mapQuery: e.target.value })} placeholder="What you would type in Google Maps" maxLength={300} /></div>
          </div>

          <div className="panel">
            <h3>Events</h3>
            <p className="muted small" style={{ margin: 0 }}>
              {isBirthday || cfg.occasion === 'anniversary'
                ? 'One event is enough.'
                : 'You can add up to 10 events.'}
            </p>
            {cfg.events.map((ev, i) => (
              <div className="evt" key={i}>
                <div className="two">
                  <div className="field" style={{ marginTop: 0 }}><label htmlFor={`en${i}`}>Name</label>
                    <input id={`en${i}`} type="text" value={ev.name} onChange={(e) => setEvent(i, 'name', e.target.value)} maxLength={80} placeholder="Haldi, Sangeet, Reception…" /></div>
                  <div className="field" style={{ marginTop: 0 }}><label htmlFor={`ew${i}`}>When</label>
                    <input id={`ew${i}`} type="text" value={ev.when} onChange={(e) => setEvent(i, 'when', e.target.value)} maxLength={80} placeholder="Thu, 11 Feb, 7:30 PM" /></div>
                </div>
                <div className="two">
                  <div className="field"><label htmlFor={`ep${i}`}>Where</label>
                    <input id={`ep${i}`} type="text" value={ev.where} onChange={(e) => setEvent(i, 'where', e.target.value)} maxLength={160} /></div>
                  <div className="field"><label htmlFor={`ed${i}`}>Dress code <span className="hint">(optional)</span></label>
                    <input id={`ed${i}`} type="text" value={ev.dressCode ?? ''} onChange={(e) => setEvent(i, 'dressCode', e.target.value)} maxLength={100} /></div>
                </div>
                {cfg.events.length > 1 && (<button type="button" className="btn small danger" style={{ marginTop: 10 }} onClick={() => set('events', cfg.events.filter((_, j) => j !== i))}>Remove event</button>)}
              </div>
            ))}
            {cfg.events.length < 10 && !isBirthday && cfg.occasion !== 'anniversary' && (
              <button type="button" className="btn small" style={{ marginTop: 12 }} onClick={() => set('events', [...cfg.events, { name: '', when: '', where: '', dressCode: '' }])}>Add an event</button>
            )}
          </div>

          <div className="panel">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div>
                <h3 style={{ margin: 0 }}>Upload Photos</h3>
                <p className="muted small" style={{ margin: '4px 0 0' }}>
                  Organize portraits in separate optional categories (Bride, Groom, Parents, Couple, Family) with automatic serial naming &amp; scene assignment.
                </p>
              </div>
              <span className="pill ok" data-photo-counter="true">
                {draftMedia.length > 0 ? draftMedia.length : cfg.photos.length}/{maxPhotos} photos included
              </span>
            </div>

            <div className="pm-launcher">
              <div className="pm-cat-chips">
                {photoProfile.categories.map((catId) => {
                  const spec = PHOTO_CATEGORY_MAP[catId];
                  const max = photoProfile.maxPerCategory[catId] ?? spec.max;
                  const count = draftMedia.filter((m) => m.category === catId).length;
                  return (
                    <span className={`pm-cat-chip ${count > 0 ? 'has' : ''}`} key={catId}>
                      {spec.shortLabel} <b>{count}/{max}</b>
                    </span>
                  );
                })}
              </div>

              {draftMedia.length > 0 && (
                <div className="thumbs" style={{ marginTop: 10 }}>
                  {draftMedia.map((m) => (
                    <div className="thumb" key={m.id} title={`${m.stdFilename} (${m.origFilename})`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.url} alt={m.stdFilename} />
                    </div>
                  ))}
                </div>
              )}

              <div className="row" style={{ marginTop: 12, justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span className="muted small">
                  {INCLUDED_TEMPLATE_PHOTOS} photos included in ₹{tpl.priceInr} base price
                  {addons.extraPhotos
                    ? ` · Extra Photo Pack active (${maxPhotos} max)`
                    : ` · Need more? Add +${ADDON_CATALOG.extraPhotos.extraPhotos} photos (${ADDON_CATALOG.extraPhotos.priceLabel}) below.`}
                </span>
                <button
                  type="button"
                  className="btn primary small"
                  onClick={() => setPhotoModalOpen(true)}
                >
                  {draftMedia.length > 0 || cfg.photos.length > 0 ? 'Manage Photos & Scenes →' : 'Open Photo Manager →'}
                </button>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>Custom MP4 Video &amp; Music</h3>
              <span className="pill ok">Included in Preview</span>
            </div>

            <div className="field">
              <label htmlFor="vid">Custom MP4 video <span className="hint">(optional · .mp4 only, up to 50 MB)</span></label>
              <input id="vid" type="file" accept="video/mp4,.mp4" onChange={(e) => addVideo(e.target.files?.[0])} />
            </div>
            {cfg.video && (
              <p className="small">
                Video attached to invitation preview.{' '}
                <button type="button" className="btn small" onClick={() => set('video', null)}>Remove video</button>
              </p>
            )}
            {videoMsg && <p className="muted small">{videoMsg}</p>}

            {tracks.length > 0 && (
              <div className="field">
                <label htmlFor="music">Background music <span className="hint">(included with template)</span></label>
                <select id="music" value={cfg.music ?? ''} onChange={(e) => set('music', e.target.value || null)}>
                  <option value="">No music</option>{tracks.map((t) => (<option key={t.id} value={t.id}>{t.name}</option>))}
                </select>
              </div>
            )}
          </div>

          <div className="panel">
            <h3>Closing</h3>
            <div className="two">
              <div className="field"><label htmlFor="cl">Closing line</label>
                <input id="cl" type="text" value={cfg.closingLine ?? ''} onChange={(e) => set('closingLine', e.target.value)} placeholder="With love, the … families" maxLength={160} /></div>
              <div className="field"><label htmlFor="ht">Hashtag <span className="hint">(optional)</span></label>
                <input id="ht" type="text" value={cfg.hashtag ?? ''} onChange={(e) => set('hashtag', e.target.value)} maxLength={40} /></div>
            </div>
          </div>

          <div className="panel">
            <h3>About you <span className="muted small">(optional)</span></h3>
            <div className="two">
              <div className="field"><label htmlFor="on">Your name</label><input id="on" type="text" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} maxLength={80} autoComplete="name" /></div>
              <div className="field"><label htmlFor="op">Your mobile number</label><input id="op" type="tel" value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} autoComplete="tel" placeholder="So we can help you if you lose your link" /></div>
            </div>
          </div>

          {/* Transparent One-Time Order Summary & Optional Add-Ons */}
          <div className="panel" style={{ borderColor: 'rgba(184, 137, 58, 0.45)', background: '#fffcf6' }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ margin: 0 }}>Selected Invitation &amp; Optional Add-Ons</h3>
              <span className="pill ok">Pay Once · No Subscription</span>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '10px 12px',
                borderRadius: 10,
                background: '#ffffff',
                border: '1px solid rgba(0,0,0,0.08)',
                marginBottom: 10,
              }}
            >
              <div>
                <strong>{tpl.name}</strong>
                <div className="muted small">
                  Ad-free live link · Unlimited views · {tpl.includedPhotos} photos included · Maps, Music &amp; Open RSVP
                </div>
              </div>
              <strong style={{ fontSize: 16 }}>₹{tpl.priceInr}</strong>
            </div>

            <div style={{ display: 'grid', gap: 8 }}>
              <label
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: addons.videoBundle ? '#fdf2f5' : '#ffffff',
                  border: addons.videoBundle ? '1px solid rgba(125,31,61,0.4)' : '1px solid rgba(0,0,0,0.08)',
                  cursor: 'pointer',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(addons.videoBundle)}
                    onChange={() => toggleAddon('videoBundle')}
                    style={{ marginTop: 3, width: 'auto' }}
                  />
                  <span>
                    <strong>{ADDON_CATALOG.videoBundle.name}</strong>{' '}
                    <span className="pill warn" style={{ fontSize: 11 }}>{ADDON_CATALOG.videoBundle.badge}</span>
                    <span className="muted small" style={{ display: 'block' }}>
                      {ADDON_CATALOG.videoBundle.description}
                    </span>
                  </span>
                </span>
                <span style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <strong>+{ADDON_CATALOG.videoBundle.priceLabel}</strong>
                  <span className="muted small" style={{ display: 'block', textDecoration: 'line-through' }}>
                    ₹{ADDON_CATALOG.videoBundle.regularPrice}
                  </span>
                </span>
              </label>

              <label
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: addons.guestList ? '#fdf9ee' : '#ffffff',
                  border: addons.guestList ? '1px solid rgba(184,137,58,0.5)' : '1px solid rgba(0,0,0,0.08)',
                  cursor: 'pointer',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(addons.guestList)}
                    onChange={() => toggleAddon('guestList')}
                    style={{ marginTop: 3, width: 'auto' }}
                  />
                  <span>
                    <strong>{ADDON_CATALOG.guestList.name}</strong>
                    <span className="muted small" style={{ display: 'block' }}>
                      {ADDON_CATALOG.guestList.description}
                    </span>
                  </span>
                </span>
                <strong style={{ whiteSpace: 'nowrap' }}>+{ADDON_CATALOG.guestList.priceLabel}</strong>
              </label>

              <label
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: addons.extraPhotos ? '#fdf9ee' : '#ffffff',
                  border: addons.extraPhotos ? '1px solid rgba(184,137,58,0.5)' : '1px solid rgba(0,0,0,0.08)',
                  cursor: 'pointer',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(addons.extraPhotos)}
                    onChange={() => toggleAddon('extraPhotos')}
                    style={{ marginTop: 3, width: 'auto' }}
                  />
                  <span>
                    <strong>{ADDON_CATALOG.extraPhotos.name} ({ADDON_CATALOG.extraPhotos.shortName})</strong>
                    <span className="muted small" style={{ display: 'block' }}>
                      {ADDON_CATALOG.extraPhotos.description}
                    </span>
                  </span>
                </span>
                <strong style={{ whiteSpace: 'nowrap' }}>+{ADDON_CATALOG.extraPhotos.priceLabel}</strong>
              </label>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: 14,
                paddingTop: 12,
                borderTop: '1px solid rgba(0,0,0,0.08)',
              }}
            >
              <div>
                <strong>One-Time Total</strong>
                {totals.savings > 0 && (
                  <span className="muted small" style={{ marginLeft: 8, color: '#1b6b43' }}>
                    You save ₹{totals.savings} with bundle!
                  </span>
                )}
              </div>
              <strong style={{ fontSize: 22 }}>₹{totals.total}</strong>
            </div>
          </div>

          {error && <div className="notice bad" role="alert" style={{ marginTop: 16 }}>{error}</div>}
          <div className="row" style={{ marginTop: 18 }}>
            <button className="btn primary" type="submit" disabled={saving || uploading > 0 || !rescheduleCheck.ok}>
              {saving ? 'Saving…' : editKey ? 'Save Changes' : `Save & Continue — ₹${totals.total}`}
            </button>
            <button type="button" className="btn mobile-preview-btn" onClick={() => setShowPreview(true)}>Preview</button>
          </div>
        </form>

        <aside className="preview-col" aria-label="Live preview">
          {frame}
        </aside>
      </div>

      {showPreview && (
        <div className="overlay" role="dialog" aria-label="Preview">
          <button className="btn small close" onClick={() => setShowPreview(false)}>Close preview</button>
          <div style={{ width: '100%', maxWidth: 360 }}>{frame}</div>
        </div>
      )}

      {photoModalOpen && (
        <div
          className="pm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Photo Manager"
          onClick={(e) => { if (e.target === e.currentTarget) setPhotoModalOpen(false); }}
        >
          <div className="pm-modal-shell">
            <PhotoManager
              manageKey={editKey || undefined}
              draftUid={draftUid}
              occasion={cfg.occasion}
              template={cfg.template}
              eventTitle={buildEventTitle(cfg)}
              eventDate={cfg.dateTime}
              draftMedia={draftMedia}
              draftAssignments={draftAssignments}
              onDraftChange={(nextMedia, nextAssign) => {
                setDraftMedia(nextMedia);
                setDraftAssignments(nextAssign);
                const orderedUrls = (
                  nextAssign.length > 0
                    ? nextAssign
                        .map((a) => nextMedia.find((m) => m.id === a.mediaId))
                        .filter((m): m is MediaItem => !!m)
                    : nextMedia
                )
                  .map((m) => m.publicUrl || m.url)
                  .filter((u, idx, arr) => !!u && arr.indexOf(u) === idx);
                set('photos', orderedUrls.slice(0, maxPhotos));
              }}
              onSavedSync={(nextMedia, nextAssign) => {
                setDraftMedia(nextMedia);
                setDraftAssignments(nextAssign);
                const orderedUrls = (
                  nextAssign.length > 0
                    ? nextAssign
                        .map((a) => nextMedia.find((m) => m.id === a.mediaId))
                        .filter((m): m is MediaItem => !!m)
                    : nextMedia
                )
                  .map((m) => m.publicUrl || m.url)
                  .filter((u, idx, arr) => !!u && arr.indexOf(u) === idx);
                set('photos', orderedUrls.slice(0, maxPhotos));
              }}
              onClose={() => setPhotoModalOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}
