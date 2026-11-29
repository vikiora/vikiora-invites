'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import InvitationView, { type TrackInfo } from './InvitationView';
import { TEMPLATES, OCCASIONS, getTemplate, isCoupleOccasion, type Template } from '@/lib/templates';
import { PLANS, PLAN_ORDER } from '@/lib/plans';
import type { InviteConfig, PlanId } from '@/lib/types';

function blank(tpl: Template): InviteConfig {
  const o = tpl.occasion;
  const couple = isCoupleOccasion(o);
  const defaultEvent =
    o === 'wedding' ? 'The Wedding'
    : o === 'engagement' ? 'Ring Ceremony'
    : o === 'birthday' ? 'Birthday Party'
    : o === 'anniversary' ? 'Anniversary Dinner'
    : o === 'housewarming' ? 'Griha Pravesh Pooja'
    : 'Celebration';
  return {
    occasion: o, template: tpl.id, language: 'en',
    names: couple ? ['', ''] : [''],
    parents: o === 'wedding' ? ['', ''] : undefined,
    age: undefined,
    hostLine: '', dateTime: '',
    venue: { name: '', address: '', mapQuery: '' },
    events: [{ name: defaultEvent, when: '', where: '', dressCode: '' }],
    photos: [], video: null, music: null, closingLine: '', hashtag: '',
  };
}

/** The preview shows sample text wherever a field is still empty. */
function withSample(c: InviteConfig, s: InviteConfig): InviteConfig {
  return {
    ...c,
    names: c.names.map((n, i) => n.trim() || s.names[i] || ''),
    parents: c.parents?.map((p, i) => p.trim() || s.parents?.[i] || ''),
    hostLine: c.hostLine?.trim() || undefined,
    dateTime: c.dateTime || s.dateTime,
    venue: { name: c.venue.name || s.venue.name, address: c.venue.address || s.venue.address, mapQuery: c.venue.mapQuery },
    events: c.events.map((e, i) => ({ name: e.name || s.events[i]?.name || 'Event', when: e.when || s.events[i]?.when || 'Date and time', where: e.where || s.events[i]?.where || c.venue.name || s.venue.name, dressCode: e.dressCode })),
    closingLine: c.closingLine?.trim() || s.closingLine,
    age: c.age ?? (c.occasion === 'birthday' ? s.age : undefined),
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

export default function CreateForm({ initialTemplate, editKey, tracks, pricingEnabled = false }: { initialTemplate: string; editKey?: string; tracks: TrackInfo[]; pricingEnabled?: boolean }) {
  const router = useRouter();
  const startTpl = getTemplate(initialTemplate) ?? TEMPLATES[0];
  const defaultPlan: PlanId = pricingEnabled ? 'free' : 'family';
  const [cfg, setCfg] = useState<InviteConfig>(() => blank(startTpl));
  const [plan, setPlan] = useState<PlanId>(defaultPlan);
  const [previewPlan, setPreviewPlan] = useState<PlanId>(defaultPlan);
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [loading, setLoading] = useState(!!editKey);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(0);
  const [videoMsg, setVideoMsg] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [saved, setSaved] = useState<Saved[]>([]);
  const tpl = getTemplate(cfg.template) ?? startTpl;

  useEffect(() => {
    try { setSaved(JSON.parse(localStorage.getItem('my-invitations') || '[]')); } catch { /* storage blocked */ }
  }, []);

  useEffect(() => {
    if (!editKey) return;
    fetch(`/api/invitations/${editKey}`).then(async (r) => {
      if (!r.ok) throw new Error('Could not find this invitation.');
      const d = await r.json();
      setCfg({ ...d.config, dateTime: d.config.dateTime });
      setPlan(d.plan); setPreviewPlan(d.plan);
      setOwnerName(d.ownerName || ''); setOwnerPhone(d.ownerPhone || '');
    }).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [editKey]);

  const set = <K extends keyof InviteConfig>(k: K, v: InviteConfig[K]) => setCfg((c) => ({ ...c, [k]: v }));
  const setName = (i: number, v: string) => setCfg((c) => ({ ...c, names: c.names.map((n, j) => (j === i ? v : n)) }));
  const setParent = (i: number, v: string) => setCfg((c) => ({ ...c, parents: (c.parents ?? ['', '']).map((n, j) => (j === i ? v : n)) }));
  const setEvent = (i: number, k: 'name' | 'when' | 'where' | 'dressCode', v: string) =>
    setCfg((c) => ({ ...c, events: c.events.map((e, j) => (j === i ? { ...e, [k]: v } : e)) }));

  const changeTemplate = (id: string) => {
    const next = getTemplate(id);
    if (!next) return;
    if (next.occasion === cfg.occasion) { set('template', id); return; }
    setCfg({ ...blank(next), language: cfg.language });
  };

  const preview = useMemo(() => withSample(cfg, tpl.sample), [cfg, tpl]);

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setError('');
    const room = 25 - cfg.photos.length;
    const list = Array.from(files).slice(0, Math.max(0, room));
    setUploading((n) => n + list.length);
    for (const f of list) {
      try {
        const blob = await shrink(f);
        const fd = new FormData();
        fd.append('file', blob, 'photo.jpg');
        const r = await fetch('/api/upload', { method: 'POST', body: fd });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'Upload failed.');
        setCfg((c) => ({ ...c, photos: [...c.photos, d.url] }));
      } catch (e) { setError(e instanceof Error ? e.message : 'Upload failed.'); }
      setUploading((n) => n - 1);
    }
  }

  async function addVideo(file: File | undefined) {
    if (!file || !editKey) return;
    setVideoMsg('Uploading video…');
    try {
      const r = await fetch('/api/video', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: editKey, contentType: file.type, size: file.size }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Could not start the upload.');
      const put = await fetch(d.uploadUrl, { method: 'PUT', headers: { 'content-type': file.type }, body: file });
      if (!put.ok) throw new Error('Upload failed.');
      set('video', d.fileUrl);
      setVideoMsg('Video added. Save to keep it.');
    } catch (e) { setVideoMsg(e instanceof Error ? e.message : 'Upload failed.'); }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(''); setSaving(true);
    try {
      const body = JSON.stringify({ config: cfg, ownerName, ownerPhone });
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
      <div className="frame"><div className="frame-scroll">
        <InvitationView key={`${tpl.id}-${previewPlan}`} config={preview} plan={previewPlan} slug="preview" guest={null} mode="preview" tracks={tracks} replayKey={replayKey} />
      </div></div>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
        <span className="frame-note" style={{ margin: 0 }}>Sample text shows where a field is empty.</span>
        <button type="button" className="btn small" onClick={() => setReplayKey((k) => k + 1)}>Replay opening</button>
      </div>
    </>
  );

  if (loading) return <p>Loading your invitation…</p>;
  const p = PLANS[plan];
  const isBirthday = cfg.occasion === 'birthday';
  const isWedding = cfg.occasion === 'wedding';
  const isCouple = isCoupleOccasion(cfg.occasion);

  return (
    <>
      <h1>{editKey ? 'Edit invitation' : 'Create your invitation'}</h1>
      {!editKey && saved.length > 0 && (
        <div className="notice" style={{ marginBottom: 16 }}>
          Your invitations on this phone:{' '}
          {saved.map((s) => (<a key={s.key} href={`/manage/${s.key}`} style={{ marginRight: 12 }}>{s.title || 'Invitation'}</a>))}
        </div>
      )}
      <div className="create">
        <form onSubmit={save} noValidate>
          <div className="panel" style={{ marginTop: 0 }}>
            <h3>Template and language</h3>
            <div className="two">
              <div className="field"><label htmlFor="tpl">Template</label>
                <select id="tpl" value={cfg.template} onChange={(e) => changeTemplate(e.target.value)}>
                  {OCCASIONS.map((o) => {
                    const list = TEMPLATES.filter((t) => t.occasion === o.id);
                    if (!list.length) return null;
                    return (
                      <optgroup key={o.id} label={o.label}>
                        {list.map((t) => (<option key={t.id} value={t.id}>{t.name}</option>))}
                      </optgroup>
                    );
                  })}
                </select>
                {!editKey && <span className="hint">Changing to another occasion clears the form.</span>}
              </div>
              <div className="field"><label htmlFor="lang">Language of the invitation</label>
                <select id="lang" value={cfg.language} onChange={(e) => set('language', e.target.value === 'hi' ? 'hi' : 'en')}>
                  <option value="en">English</option><option value="hi">Hindi</option>
                </select></div>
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
                : pricingEnabled
                  ? `Your ${p.name} plan shows ${p.maxEvents} event${p.maxEvents > 1 ? 's' : ''}. The Family plan shows up to ${PLANS.family.maxEvents}.`
                  : `You can add up to ${p.maxEvents} events.`}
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
            <h3>Photos</h3>
            <p className="muted small" style={{ margin: 0 }}>
              {pricingEnabled ? `Your ${p.name} plan shows ${p.maxPhotos} photos.` : `Add up to ${p.maxPhotos} photos.`} Photos are shrunk on your phone before upload.
            </p>
            <div className="field"><label htmlFor="photos">Add photos</label>
              <input id="photos" type="file" accept="image/*" multiple onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} /></div>
            {uploading > 0 && <p className="muted small">Uploading {uploading}…</p>}
            <div className="thumbs">
              {cfg.photos.map((u, i) => (
                <div className="thumb" key={u}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u.replace('-1600.webp', '-800.webp')} alt="" />
                  <button type="button" aria-label="Remove photo" onClick={() => set('photos', cfg.photos.filter((_, j) => j !== i))}>×</button>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <h3>Video and music</h3>
            {p.video && editKey ? (
              <>
                <div className="field"><label htmlFor="vid">Your own video <span className="hint">(MP4 or WebM, up to 50 MB, about 60 seconds)</span></label>
                  <input id="vid" type="file" accept="video/mp4,video/webm" onChange={(e) => addVideo(e.target.files?.[0])} /></div>
                {cfg.video && <p className="small">A video is attached. <button type="button" className="btn small" onClick={() => set('video', null)}>Remove video</button></p>}
                {videoMsg && <p className="muted small">{videoMsg}</p>}
              </>
            ) : (
              <p className="muted small" style={{ margin: 0 }}>
                {pricingEnabled
                  ? 'You can upload one video you already have with the Family plan. We do not make videos. Save the invitation, then upgrade from its management page.'
                  : 'You can upload one video you already have (up to 50 MB). Save the invitation first, then click Edit from your management page to attach your video.'}
              </p>
            )}
            {tracks.length > 0 && (
              <div className="field"><label htmlFor="music">Music <span className="hint">(Family plan)</span></label>
                <select id="music" value={cfg.music ?? ''} onChange={(e) => set('music', e.target.value || null)}>
                  <option value="">No music</option>{tracks.map((t) => (<option key={t.id} value={t.id}>{t.name}</option>))}
                </select></div>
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

          {error && <div className="notice bad" role="alert" style={{ marginTop: 16 }}>{error}</div>}
          <div className="row" style={{ marginTop: 18 }}>
            <button className="btn primary" type="submit" disabled={saving || uploading > 0}>{saving ? 'Saving…' : editKey ? 'Save changes' : 'Save and get my link'}</button>
            <button type="button" className="btn mobile-preview-btn" onClick={() => setShowPreview(true)}>Preview</button>
          </div>
        </form>

        <aside className="preview-col" aria-label="Live preview">
          {pricingEnabled && (
            <div className="field" style={{ marginTop: 0, marginBottom: 12 }}>
              <label htmlFor="pp">Preview as plan</label>
              <select id="pp" value={previewPlan} onChange={(e) => setPreviewPlan(e.target.value as PlanId)}>
                {PLAN_ORDER.map((id) => (<option key={id} value={id}>{PLANS[id].name}</option>))}
              </select>
            </div>
          )}
          {frame}
        </aside>
      </div>

      {showPreview && (
        <div className="overlay" role="dialog" aria-label="Preview">
          <button className="btn small close" onClick={() => setShowPreview(false)}>Close preview</button>
          <div style={{ width: '100%', maxWidth: 360 }}>{frame}</div>
        </div>
      )}
    </>
  );
}
