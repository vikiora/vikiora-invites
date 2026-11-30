'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { GuestView, InviteConfig, PlanId } from '@/lib/types';
import { PLANS } from '@/lib/plans';
import { compileTemplate } from '@/lib/template-compiler';
import { formatExpiryDate } from '@/lib/expiry';
import { t as tr, type Dict } from '@/lib/i18n';
import { buildTemplateLocaleContract } from '@/lib/locale-registry';
import { BRAND } from '@/lib/brand';

export type Mode = 'live' | 'demo' | 'preview';
export type TrackInfo = { id: string; name: string; file: string };

type Props = {
  rawHtml: string;
  config: InviteConfig;
  plan: PlanId;
  slug: string;
  guest: GuestView;
  mode: Mode;
  tracks?: TrackInfo[];
  footer?: ReactNode;
  replayKey?: number;
  expiresAt?: string | null;
};

type SlotNodes = {
  calendar: Element | null;
  rsvp: Element | null;
  ad: Element | null;
};

const WIDGET_CSS = `
  .vk-cal-row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:10px}
  .vk-btn{display:inline-flex;align-items:center;justify-content:center;padding:10px 18px;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;text-decoration:none;font:inherit;font-size:12px;letter-spacing:.12em;text-transform:uppercase;cursor:pointer}
  .vk-btn.solid{background:#6e1834;border-color:#6e1834;color:#fff}
  .vk-btn:disabled{opacity:.6;cursor:default}
  .vk-rsvp{background:#ffffff;color:#23131b;border-radius:18px;padding:24px 18px;border:1px solid rgba(184,137,58,.55);box-shadow:0 14px 30px rgba(0,0,0,.1);text-align:left;font-family:system-ui,-apple-system,sans-serif}
  .vk-rsvp-head{text-align:center;margin-bottom:14px}
  .vk-rsvp-eyebrow{font-size:10.5px;letter-spacing:.2em;text-transform:uppercase;color:#7a6068}
  .vk-rsvp-head h3{margin:4px 0 0;font-size:24px;color:#23131b}
  .vk-field{display:flex;flex-direction:column;gap:6px;margin-top:14px}
  .vk-field label,.vk-field legend{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#6e5861;padding:0;font-weight:600}
  .vk-field input[type=text],.vk-field textarea{font:inherit;font-size:15px;color:#23131b;padding:10px 12px;border-radius:10px;border:1px solid #d9c4b0;background:#fcf8f3;width:100%;box-sizing:border-box}
  .vk-field textarea{resize:vertical;min-height:68px}
  fieldset.vk-field{border:0;margin:14px 0 0;padding:0;min-width:0}
  .vk-seg{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px}
  .vk-seg input{position:absolute;opacity:0;pointer-events:none}
  .vk-seg label{display:block;text-align:center;letter-spacing:0;text-transform:none;font-size:13.5px;font-weight:500;color:#23131b;padding:10px 8px;border-radius:10px;border:1px solid #d9c4b0;background:#fcf8f3;cursor:pointer}
  .vk-seg input:checked+label{background:#6e1834;color:#fff;border-color:#6e1834}
  .vk-step{display:flex;align-items:center;gap:14px}
  .vk-step button{width:36px;height:36px;border-radius:50%;border:1px solid #d9c4b0;background:#fcf8f3;font-size:18px;color:#6e1834;cursor:pointer}
  .vk-step output{font-size:22px;font-weight:600;min-width:2ch;text-align:center}
  .vk-rsvp .vk-btn.solid{margin-top:18px;width:100%;padding:12px}
  .vk-thanks{margin-top:14px;padding:14px;border-radius:12px;background:#e9f7ef;color:#1f7a4d;text-align:center;font-size:15px;font-weight:500}
  .vk-err{margin-top:10px;color:#b3261e;font-size:13px}
  .vk-ad-foot{margin-top:22px;padding:14px;border-radius:12px;border:1px dashed rgba(184,137,58,.6);text-align:center;font-size:12px;opacity:.9}
  .vk-ad-foot a{color:inherit;font-weight:600}
  .vk-privacy-note{margin-top:16px;text-align:center;font-size:11.5px;opacity:.76;line-height:1.45}
`;

export default function TemplateRenderer({
  rawHtml,
  config,
  plan: planId,
  slug,
  guest,
  mode,
  tracks = [],
  footer,
  replayKey = 0,
  expiresAt,
}: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [slots, setSlots] = useState<SlotNodes>({ calendar: null, rsvp: null, ad: null });

  const plan = PLANS[planId] ?? PLANS.free;
  const localeContract = useMemo(
    () => buildTemplateLocaleContract(config.country || 'IN', config.language),
    [config.country, config.language],
  );
  const lang = localeContract.language;
  const T = useCallback((k: keyof Dict, v?: Record<string, string | number>) => tr(lang, k, v), [lang]);
  const live = mode === 'live';
  const personal = guest && plan.personalLinks ? guest : null;
  const track = plan.music ? tracks.find((x) => x.id === config.music) : undefined;

  const send = useCallback(
    (type: string) => {
      if (!live) return;
      fetch('/api/track', {
        method: 'POST',
        keepalive: true,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ slug, g: guest?.code, type }),
      }).catch(() => {});
    },
    [live, slug, guest?.code],
  );

  useEffect(() => {
    send('opened');
  }, [send]);

  const compiledHtml = useMemo(
    () =>
      compileTemplate(rawHtml, {
        config,
        plan: planId,
        guest,
        preview: mode === 'preview',
        skipGate: mode === 'preview' && replayKey === 0,
      }),
    [rawHtml, config, planId, guest, mode, replayKey],
  );

  const attachSlots = useCallback(() => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc) return;
    if (!doc.querySelector('style[data-vikiora-widgets]')) {
      const style = doc.createElement('style');
      style.setAttribute('data-vikiora-widgets', 'true');
      style.textContent = WIDGET_CSS;
      doc.head?.appendChild(style);
    }
    setSlots({
      calendar: doc.querySelector('[data-slot="calendar"]'),
      rsvp: doc.querySelector('[data-slot="rsvp"]'),
      ad: doc.querySelector('[data-slot="ad"]'),
    });
  }, []);

  // Attach immediately if SSR iframe finished loading before React hydrated, and reset on srcDoc change.
  useEffect(() => {
    setSlots({ calendar: null, rsvp: null, ad: null });
    const tryAttach = () => {
      const doc = iframeRef.current?.contentDocument;
      if (doc && doc.readyState === 'complete' && doc.querySelector('[data-slot]')) {
        attachSlots();
        return true;
      }
      return false;
    };
    if (tryAttach()) return;
    const t = setTimeout(tryAttach, 80);
    return () => clearTimeout(t);
  }, [compiledHtml, replayKey, attachSlots]);

  const dt = new Date(config.dateTime);
  const validDt = !Number.isNaN(dt.getTime()) ? dt : new Date('2027-02-12T20:30:00+05:30');
  const title = config.names.filter(Boolean).join(' & ') || 'Invitation';
  const gcal = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const gUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${gcal(validDt)}/${gcal(new Date(validDt.getTime() + 3 * 3600_000))}&location=${encodeURIComponent(`${config.venue.name}, ${config.venue.address}`)}`;

  const toggleMusic = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) a.play().then(() => setPlaying(true)).catch(() => {});
    else { a.pause(); setPlaying(false); }
  };

  return (
    <div
      data-template-renderer="true"
      data-plan={planId}
      data-has-rsvp={plan.rsvp ? 'true' : 'false'}
      data-has-ads={plan.ads ? 'true' : 'false'}
      style={
        mode === 'preview'
          ? { position: 'relative', width: '100%', height: '100%' }
          : { position: 'relative', width: '100%', height: '100dvh', minHeight: '100vh' }
      }
    >
      <iframe
        key={`${config.template}-${replayKey}`}
        ref={iframeRef}
        title={title}
        srcDoc={compiledHtml}
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        onLoad={attachSlots}
        style={{ width: '100%', height: '100%', border: 0, display: 'block', background: '#fff' }}
      />

      {track && <audio ref={audioRef} src={track.file} loop preload="none" />}
      {track && mode !== 'preview' && (
        <button
          type="button"
          onClick={toggleMusic}
          aria-label={T('muteMusic')}
          style={{
            position: 'fixed', right: 14, bottom: 14, zIndex: 40, width: 44, height: 44,
            borderRadius: '50%', border: '1px solid #b8893a', background: '#fff', color: '#6e1834',
            cursor: 'pointer', fontSize: 11, boxShadow: '0 6px 16px rgba(0,0,0,.2)',
          }}
        >
          {playing ? 'On' : 'Off'}
        </button>
      )}

      {slots.calendar &&
        createPortal(
          <div className="vk-cal-row">
            <a className="vk-btn" href={gUrl} target="_blank" rel="noopener noreferrer" onClick={() => send('calendar')}>
              {T('addToCalendar')}
            </a>
            {planId !== 'free' && (
              <a className="vk-btn" href={`/api/ics/${slug}`} target="_top" onClick={() => send('calendar')}>
                .ics
              </a>
            )}
          </div>,
          slots.calendar,
        )}

      {slots.rsvp &&
        plan.rsvp &&
        createPortal(
          <RsvpWidget slug={slug} guest={personal} live={live} T={T} onDone={() => send('rsvp')} />,
          slots.rsvp,
        )}

      {slots.ad &&
        (plan.ads || expiresAt) &&
        createPortal(
          <>
            {plan.ads && (
              <div className="vk-ad-foot">
                {T('madeWith')} {BRAND}.{' '}
                <a href="/templates" target="_top">{T('createYours')}</a>
                {footer ? <div style={{ marginTop: 12 }}>{footer}</div> : null}
              </div>
            )}
            {expiresAt && (
              <div className="vk-privacy-note">
                🛡️ Privacy-First: Active until {formatExpiryDate(expiresAt)}. Media &amp; guest data auto-removed afterward.
              </div>
            )}
          </>,
          slots.ad,
        )}
    </div>
  );
}

function RsvpWidget({
  slug,
  guest,
  live,
  T,
  onDone,
}: {
  slug: string;
  guest: GuestView;
  live: boolean;
  T: (k: keyof Dict) => string;
  onDone: () => void;
}) {
  const [name, setName] = useState('');
  const [reply, setReply] = useState<'yes' | 'no' | 'maybe'>('yes');
  const [people, setPeople] = useState(2);
  const [note, setNote] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [msg, setMsg] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guest && !name.trim()) {
      setMsg(T('yourName'));
      setState('error');
      return;
    }
    if (!live) {
      setState('done');
      return;
    }
    setState('sending');
    try {
      const res = await fetch('/api/rsvp', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ slug, g: guest?.code, name, reply, people, note }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || T('replyFailed'));
      setState('done');
      onDone();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : T('replyFailed'));
      setState('error');
    }
  };

  return (
    <form className="vk-rsvp" onSubmit={submit} noValidate>
      <div className="vk-rsvp-head">
        <div className="vk-rsvp-eyebrow">{T('rsvpEyebrow')}</div>
        <h3>{T('rsvpTitle')}</h3>
      </div>
      {!guest && (
        <div className="vk-field">
          <label htmlFor="vk-rsvp-name">{T('yourName')}</label>
          <input id="vk-rsvp-name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
      )}
      <fieldset className="vk-field">
        <legend>{T('yourReply')}</legend>
        <div className="vk-seg">
          <input type="radio" name="vk-reply" id="vk-r-yes" checked={reply === 'yes'} onChange={() => setReply('yes')} />
          <label htmlFor="vk-r-yes">{T('accept')}</label>
          <input type="radio" name="vk-reply" id="vk-r-no" checked={reply === 'no'} onChange={() => setReply('no')} />
          <label htmlFor="vk-r-no">{T('decline')}</label>
        </div>
      </fieldset>
      {reply !== 'no' && (
        <div className="vk-field">
          <label htmlFor="vk-r-ppl">{T('numberOfGuests')}</label>
          <div className="vk-step">
            <button type="button" onClick={() => setPeople(Math.max(1, people - 1))} aria-label="-">&minus;</button>
            <output id="vk-r-ppl">{people}</output>
            <button type="button" onClick={() => setPeople(Math.min(10, people + 1))} aria-label="+">+</button>
          </div>
        </div>
      )}
      <div className="vk-field">
        <label htmlFor="vk-r-note">{T('note')}</label>
        <textarea id="vk-r-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={T('notePh')} maxLength={500} />
      </div>
      {state !== 'done' && (
        <button className="vk-btn solid" type="submit" disabled={state === 'sending'}>
          {T('send')}
        </button>
      )}
      {state === 'error' && <div className="vk-err" role="alert">{msg}</div>}
      {state === 'done' && <div className="vk-thanks" role="status">{reply === 'no' ? T('thanksNo') : T('thanksYes')}</div>}
    </form>
  );
}
