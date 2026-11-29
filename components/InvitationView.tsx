'use client';
import './invitation.css';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { GuestView, InviteConfig, PlanId } from '@/lib/types';
import { PLANS } from '@/lib/plans';
import { getTemplate, isCoupleOccasion, type Theme } from '@/lib/templates';
import { t as tr, type Dict } from '@/lib/i18n';
import { BRAND } from '@/lib/brand';
import Gate, { GATE_DURATION_MS, type GatePhase } from './Gate';

export type Mode = 'live' | 'demo' | 'preview';
export type TrackInfo = { id: string; name: string; file: string };

type Props = {
  config: InviteConfig;
  plan: PlanId;
  slug: string;
  guest: GuestView;
  mode: Mode;
  tracks?: TrackInfo[];
  footer?: ReactNode;
  replayKey?: number;
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const firstGrapheme = (s: string) => {
  const t = s.trim();
  if (!t) return '';
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    const first = seg.segment(t)[Symbol.iterator]().next().value;
    if (first?.segment) return first.segment;
  }
  return Array.from(t)[0] ?? '';
};

const lum = (hex: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};

export default function InvitationView({ config, plan: planId, slug, guest, mode, tracks = [], footer, replayKey = 0 }: Props) {
  const tpl = getTemplate(config.template) ?? getTemplate('royal-rose')!;
  const th = tpl.theme;
  const plan = PLANS[planId];
  const lang = config.language;
  const T = (k: keyof Dict, v?: Record<string, string | number>) => tr(lang, k, v);
  const live = mode === 'live';
  const [phase, setPhase] = useState<GatePhase>(mode === 'preview' ? 'done' : 'closed');
  const opened = phase === 'done';
  const rootRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (replayKey > 0) {
      if (timerRef.current) clearTimeout(timerRef.current);
      setPhase('closed');
    }
  }, [replayKey]);

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const events = config.events.slice(0, plan.maxEvents);
  const photos = config.photos.slice(0, plan.maxPhotos);
  const video = plan.video ? config.video : null;
  const track = plan.music ? tracks.find((x) => x.id === config.music) : undefined;
  const personal = guest && plan.personalLinks ? guest : null;

  const dt = new Date(config.dateTime);
  const loc = lang === 'hi' ? 'hi-IN' : 'en-IN';
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(loc, { timeZone: 'Asia/Kolkata', ...o }).format(dt);
  const fullDate = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const dateShort = fmt({ day: 'numeric', month: 'short', year: 'numeric' });

  const send = useCallback(
    (type: string) => {
      if (!live) return;
      fetch('/api/track', {
        method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ slug, g: guest?.code, type }),
      }).catch(() => {});
    },
    [live, slug, guest?.code],
  );

  useEffect(() => { send('opened'); }, [send]);

  // Keep the page still until the guest taps the gate.
  useEffect(() => {
    if (mode === 'preview') return;
    document.body.style.overflow = opened ? '' : 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [opened, mode]);

  const open = () => {
    if (phase !== 'closed') return;
    audioRef.current?.play().then(() => setPlaying(true)).catch(() => {});
    if (prefersReducedMotion()) {
      setPhase('done');
      return;
    }
    window.dispatchEvent(new Event('inv-burst'));
    const ms = GATE_DURATION_MS[th.gate] ?? 950;
    setPhase('opening');
    timerRef.current = setTimeout(() => setPhase('done'), ms);
  };

  // music
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const toggleMusic = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) a.play().then(() => setPlaying(true)).catch(() => {});
    else { a.pause(); setPlaying(false); }
  };

  const cssVars = {
    '--bg': th.bg, '--bg2': th.bg2, '--paper': th.paper, '--ink': th.ink, '--muted': th.muted,
    '--accent': th.accent, '--accent2': th.accent2, '--gold': th.gold, '--display': th.display, '--body': th.body,
    '--curtain': th.accent2,
  } as React.CSSProperties;

  const names = config.names;
  const isWedding = config.occasion === 'wedding';
  const isBirthday = config.occasion === 'birthday';
  const isCouple = isCoupleOccasion(config.occasion);
  const defaultLine =
    config.occasion === 'wedding' ? T('requestPleasure')
    : config.occasion === 'engagement' ? T('engagementLine')
    : config.occasion === 'anniversary' ? T('anniversaryLine')
    : config.occasion === 'housewarming' ? T('housewarmingLine')
    : config.occasion === 'celebration' ? T('celebrationLine')
    : T('birthdayLine', { age: config.age ?? '' });
  const mono = names.map(firstGrapheme).filter(Boolean).join('&');
  const title = names.join(' & ');

  return (
    <div ref={rootRef} lang={lang} className={`inv ${lang === 'hi' ? 'hi' : ''} ${mode === 'preview' ? 'preview' : ''}`} style={cssVars}>
      <Petals shape={th.petals.shape} colors={th.petals.colors} enabled={mode !== 'preview'} />

      <Gate
        kind={th.gate}
        theme={th}
        phase={phase}
        onOpen={open}
        title={title}
        mono={mono}
        age={config.age}
        dateShort={dateShort}
        venueName={config.venue.name}
        guestName={personal?.name}
        T={T}
      />

      {track && <audio ref={audioRef} src={track.file} loop preload="none" />}
      {track && opened && (
        <button type="button" className="inv-music" onClick={toggleMusic} aria-label={T('muteMusic')}>{playing ? 'On' : 'Off'}</button>
      )}

      <div className="inv-wrap">
        <section className="inv-arch" aria-label={title}>
          <div className="inv-mono">{mono}</div>
          {personal && <div className="dear">{T('dear', { name: personal.name })}</div>}
          {isWedding && <div className="eyebrow">{T('together')}</div>}
          {!isCouple ? (
            <>
              <div className="name">{names[0]}</div>
              {isBirthday && config.age ? <div className="age-badge">{config.age}</div> : null}
              <p className="line">{config.hostLine || defaultLine}</p>
            </>
          ) : (
            <>
              <div className="name">{names[0]}</div>
              {isWedding && config.parents?.[0] && (<><div className="of">{T('sonOf')}</div><p className="parents">{config.parents[0]}</p></>)}
              <div className="amp">&amp;</div>
              <div className="name">{names[1]}</div>
              {isWedding && config.parents?.[1] && (<><div className="of">{T('daughterOf')}</div><p className="parents">{config.parents[1]}</p></>)}
              <p className="line">{config.hostLine || defaultLine}</p>
            </>
          )}
        </section>

        <SaveTheDate dt={dt} fullDate={fullDate} fmt={fmt} lang={lang} T={T} venue={config.venue.name} plan={planId}
          slug={slug} onCalendar={() => send('calendar')} title={title} config={config} />

        <section className="center" aria-label={T('celebrations')}>
          <div className="eyebrow">{T('celebrations')}</div>
          <h2>{isBirthday ? config.events[0]?.name : T('celebrations')}</h2>
          <EventRail events={events} th={th} T={T} />
        </section>

        {photos.length > 0 && (
          <section className="center" aria-label={T('moments')}>
            <div className="eyebrow">{T('moments')}</div>
            <div className={`inv-photos ${photos.length === 1 ? 'one' : ''}`}>
              {photos.map((u, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={u} src={u.replace('-1600.webp', '-800.webp')} srcSet={`${u.replace('-1600.webp', '-800.webp')} 800w, ${u} 1600w`} sizes="82vw" alt="" loading={i === 0 ? 'eager' : 'lazy'} />
              ))}
            </div>
          </section>
        )}

        {video && (
          <section className="center" aria-label={T('video')}>
            <div className="eyebrow">{T('video')}</div>
            <div className="inv-video">
              <video src={video} controls playsInline preload="metadata" onPlay={() => send('video')} />
            </div>
          </section>
        )}

        <Venue config={config} T={T} onMap={() => send('map')} />

        {plan.rsvp && <Rsvp slug={slug} guest={personal} live={live} T={T} onDone={() => send('rsvp')} />}

        <footer className="center">
          <div className="inv-sign">{config.closingLine}</div>
          {config.hashtag && <div className="inv-foot">{config.hashtag}</div>}
          {plan.ads && (
            <div className="inv-free-foot">
              {T('madeWith')} {BRAND}. <Link href="/templates">{T('createYours')}</Link>
              {footer ? <div style={{ marginTop: 14 }}>{footer}</div> : null}
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}

/* ---------- Save the date ---------- */
function SaveTheDate({ dt, fullDate, fmt, lang, T, venue, slug, onCalendar, title, config, plan }: {
  dt: Date; fullDate: string; fmt: (o: Intl.DateTimeFormatOptions) => string; lang: string;
  T: (k: keyof Dict, v?: Record<string, string | number>) => string; venue: string; slug: string;
  onCalendar: () => void; title: string; config: InviteConfig; plan: PlanId;
}) {
  const MAXH = 300;
  const paperRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(0);
  const drag = useRef<{ y: number; o: number; moved: boolean } | null>(null);
  const boxRef = useRef<HTMLElement>(null);
  const setO = (v: number, smooth: boolean) => {
    const o = Math.min(1, Math.max(0, v));
    setOpen(o);
    if (paperRef.current) {
      paperRef.current.style.transition = smooth ? 'height .6s cubic-bezier(.3,.8,.3,1)' : 'none';
      paperRef.current.style.height = o * MAXH + 'px';
    }
  };
  const openRef = useRef(0);
  openRef.current = open;

  useEffect(() => {
    if (prefersReducedMotion()) { setO(1, false); return; }
    const el = boxRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((en) => {
      if (en[0].isIntersecting) {
        const timer = setTimeout(() => { if (openRef.current === 0 && !drag.current) setO(1, true); }, 1400);
        io.disconnect();
        return () => clearTimeout(timer);
      }
    }, { threshold: 0.9 });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const end = () => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved) setO(openRef.current > 0.5 ? 0 : 1, true);
    else setO(openRef.current > 0.35 ? 1 : 0, true);
    drag.current = null;
  };

  const gcal = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const gUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${gcal(dt)}/${gcal(new Date(dt.getTime() + 3 * 3600_000))}&location=${encodeURIComponent(`${config.venue.name}, ${config.venue.address}`)}`;

  return (
    <section className="inv-scrollbox" ref={boxRef} aria-label={T('saveTheDate')}>
      <div className="eyebrow">{T('saveTheDate')}</div>
      <div className="inv-scroll">
        <div className="inv-rod" />
        <div className="inv-paper" ref={paperRef}>
          <div className="inv-paper-in">
            <div className="dow">{fmt({ weekday: 'long' })}</div>
            <div className="day">{fmt({ day: 'numeric' })}</div>
            <div className="mon">{fmt({ month: 'long' })}</div>
            <div className="yr">{fmt({ year: 'numeric' })}</div>
            <div className="at">{fmt({ hour: 'numeric', minute: '2-digit' })} · {venue}</div>
          </div>
        </div>
        <div
          className={`inv-handle ${open < 0.02 ? 'nudge' : ''}`} role="button" tabIndex={0}
          aria-label={T('pullToReveal')}
          onPointerDown={(e) => { drag.current = { y: e.clientY, o: openRef.current, moved: false }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { const d = drag.current; if (!d) return; const dy = e.clientY - d.y; if (Math.abs(dy) > 4) d.moved = true; setO(d.o + dy / MAXH, false); }}
          onPointerUp={end} onPointerCancel={end}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setO(openRef.current > 0.5 ? 0 : 1, true); } }}
        >
          <div className="inv-rod" />
          <div className="tassel"><i /><b /></div>
        </div>
      </div>
      <div className="inv-pull">{open > 0.9 ? T('seeYouOn', { date: fullDate }) : T('pullToReveal')}</div>
      <Countdown target={dt} T={T} />
      <div className="inv-row">
        <a className="inv-btn" href={gUrl} target="_blank" rel="noopener noreferrer" onClick={onCalendar}>{T('addToCalendar')}</a>
        {plan !== 'free' && <a className="inv-btn" href={`/api/ics/${slug}`} onClick={onCalendar}>.ics</a>}
      </div>
    </section>
  );
}

function Countdown({ target, T }: { target: Date; T: (k: keyof Dict) => string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);
  if (now === null) return <div className="inv-count" />;
  let s = Math.floor((target.getTime() - now) / 1000);
  if (s <= 0) return <div className="inv-count"><div style={{ minWidth: 0, padding: '10px 22px' }}><strong style={{ fontSize: 22 }}>{T('begun')}</strong></div></div>;
  const d = Math.floor(s / 86400); s %= 86400;
  const h = Math.floor(s / 3600); s %= 3600;
  const m = Math.floor(s / 60); s %= 60;
  const cells: [string, number][] = [[T('days'), d], [T('hrs'), h], [T('min'), m], [T('sec'), s]];
  return (
    <div className="inv-count">
      {cells.map(([l, v]) => (<div key={l}><strong>{String(v).padStart(2, '0')}</strong><span>{l}</span></div>))}
    </div>
  );
}

/* ---------- Events ---------- */
const LOTUS = (
  <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    <path d="M32 12c6 8 6 20 0 30-6-10-6-22 0-30Z" /><path d="M32 42C22 40 14 32 12 22c10 0 18 6 20 20Z" /><path d="M32 42c10-2 18-10 20-20-10 0-18 6-20 20Z" />
    <path d="M32 48c-8-2-14-6-18-12 8-2 14 2 18 12Z" opacity=".6" /><path d="M32 48c8-2 14-6 18-12-8-2-14 2-18 12Z" opacity=".6" /><path d="M20 54h24" opacity=".6" />
  </svg>
);

function EventRail({ events, th, T }: { events: InviteConfig['events']; th: Theme; T: (k: keyof Dict) => string }) {
  const railRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const stops: [string, string][] = [[th.accent, th.accent2], [th.gold, th.accent], [th.accent2, th.accent], [th.accent, th.gold], [th.gold, th.accent2]];
  const update = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;
    const mid = rail.scrollLeft + rail.clientWidth / 2;
    let best = 0, bd = 1e9;
    Array.from(rail.children).forEach((c, i) => {
      const el = c as HTMLElement;
      const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid);
      if (d < bd) { bd = d; best = i; }
      const k = Math.min(1, d / 260);
      el.style.transform = `scale(${(1 - k * 0.09).toFixed(3)})`;
      el.style.opacity = String((1 - k * 0.35).toFixed(2));
    });
    setActive(best);
  }, []);
  useEffect(() => { update(); window.addEventListener('resize', update); return () => window.removeEventListener('resize', update); }, [update, events.length]);

  const goTo = (i: number) => {
    const rail = railRef.current; const el = rail?.children[i] as HTMLElement | undefined;
    if (rail && el) rail.scrollTo({ left: el.offsetLeft - (rail.clientWidth - el.offsetWidth) / 2, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };
  const single = events.length === 1;
  return (
    <>
      <div className={`inv-rail ${single ? 'single' : ''}`} ref={railRef} onScroll={() => requestAnimationFrame(update)} tabIndex={single ? -1 : 0}>
        {events.map((e, i) => {
          const [a, b] = stops[i % stops.length];
          const light = (lum(a) + lum(b)) / 2 > 0.4;
          return (
            <article className="inv-fcard" key={i} style={{ ['--grad' as string]: `linear-gradient(160deg,${a},${b})`, ['--fc' as string]: light ? '#2a1a00' : '#fff' }}>
              {LOTUS}
              <div className="when">{e.when}</div>
              <h3>{e.name}</h3>
              <div className="where">{e.where}</div>
              {e.dressCode && <div className="dress"><small>{T('dressCode')}</small>{e.dressCode}</div>}
            </article>
          );
        })}
      </div>
      {!single && (
        <>
          <div className="inv-dots">{events.map((e, i) => (<button type="button" key={i} className={i === active ? 'on' : ''} onClick={() => goTo(i)} aria-label={e.name} />))}</div>
          <div className="inv-swipe">&lsaquo; {T('swipe')} &rsaquo;</div>
        </>
      )}
    </>
  );
}

/* ---------- Venue ---------- */
function Venue({ config, T, onMap }: { config: InviteConfig; T: (k: keyof Dict) => string; onMap: () => void }) {
  const [copied, setCopied] = useState(false);
  const query = config.venue.mapQuery || `${config.venue.name} ${config.venue.address}`;
  const label = config.venue.name.length > 30 ? config.venue.name.slice(0, 29) + '…' : config.venue.name;
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${config.venue.name}, ${config.venue.address}`); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  };
  return (
    <section className="center" aria-label={T('location')}>
      <div className="eyebrow">{T('location')}</div>
      <h2>{T('howToReach')}</h2>
      <div className="inv-map">
        <svg viewBox="0 0 400 260" role="img" aria-label={config.venue.name}>
          <rect width="400" height="260" fill="var(--bg2)" />
          <path d="M-10 190 C80 150 150 210 230 170 S360 120 410 140 L410 270 L-10 270Z" fill="var(--gold)" opacity=".22" />
          <path d="M-10 60 C70 90 120 30 200 50 S330 90 410 40" stroke="var(--paper)" strokeWidth="14" fill="none" opacity=".85" />
          <path d="M60 -10 C80 70 40 150 90 270" stroke="var(--paper)" strokeWidth="10" fill="none" opacity=".85" />
          <path d="M250 -10 C240 80 300 120 270 270" stroke="var(--paper)" strokeWidth="8" fill="none" opacity=".7" />
          <path d="M52 214 C110 190 120 120 180 128 S250 190 318 104" stroke="var(--accent2)" strokeWidth="3" strokeDasharray="3 8" strokeLinecap="round" fill="none" />
          <circle cx="52" cy="214" r="7" fill="var(--paper)" stroke="var(--accent2)" strokeWidth="3" />
          <g transform="translate(318 104)">
            <circle r="16" fill="var(--accent)" opacity=".2"><animate attributeName="r" values="10;24;10" dur="2.4s" repeatCount="indefinite" /></circle>
            <path d="M0 -26 C-12 -26 -18 -17 -18 -9 C-18 4 0 18 0 18 C0 18 18 4 18 -9 C18 -17 12 -26 0 -26Z" fill="var(--accent)" />
            <circle cy="-9" r="6" fill="var(--paper)" />
          </g>
          <text x="318" y="66" textAnchor="middle" fontSize="16" fontStyle="italic" fill="var(--ink)" style={{ fontFamily: 'var(--display)' }}>{label}</text>
        </svg>
      </div>
      <p className="inv-venue">{config.venue.name}</p>
      <p className="inv-addr">{config.venue.address}</p>
      <div className="actions">
        <a className="inv-btn solid" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`} target="_blank" rel="noopener noreferrer" onClick={onMap}>{T('getDirections')}</a>
        <button type="button" className="inv-btn" onClick={copy}>{copied ? T('copied') : T('copyAddress')}</button>
      </div>
    </section>
  );
}

/* ---------- RSVP ---------- */
function Rsvp({ slug, guest, live, T, onDone }: { slug: string; guest: GuestView; live: boolean; T: (k: keyof Dict) => string; onDone: () => void }) {
  const [name, setName] = useState('');
  const [reply, setReply] = useState<'yes' | 'no' | 'maybe'>('yes');
  const [people, setPeople] = useState(2);
  const [note, setNote] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [msg, setMsg] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guest && !name.trim()) { setMsg(T('yourName')); setState('error'); return; }
    if (!live) { setState('done'); return; } // demo and preview: nothing is saved
    setState('sending');
    try {
      const res = await fetch('/api/rsvp', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ slug, g: guest?.code, name, reply, people, note }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || T('replyFailed'));
      setState('done'); onDone();
    } catch (err) { setMsg(err instanceof Error ? err.message : T('replyFailed')); setState('error'); }
  };

  return (
    <section aria-label={T('rsvpTitle')}>
      <form className="inv-rsvp" onSubmit={submit} noValidate>
        <div className="center"><div className="eyebrow">{T('rsvpEyebrow')}</div><h2>{T('rsvpTitle')}</h2></div>
        {!guest && (
          <div className="inv-field"><label htmlFor="rsvp-name">{T('yourName')}</label>
            <input id="rsvp-name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></div>
        )}
        <fieldset className="inv-field"><legend>{T('yourReply')}</legend>
          <div className="inv-seg">
            <input type="radio" name="reply" id="r-yes" checked={reply === 'yes'} onChange={() => setReply('yes')} /><label htmlFor="r-yes">{T('accept')}</label>
            <input type="radio" name="reply" id="r-no" checked={reply === 'no'} onChange={() => setReply('no')} /><label htmlFor="r-no">{T('decline')}</label>
          </div>
        </fieldset>
        {reply !== 'no' && (
          <div className="inv-field"><label htmlFor="r-ppl">{T('numberOfGuests')}</label>
            <div className="inv-step">
              <button type="button" onClick={() => setPeople(Math.max(1, people - 1))} aria-label="-">&minus;</button>
              <output id="r-ppl">{people}</output>
              <button type="button" onClick={() => setPeople(Math.min(10, people + 1))} aria-label="+">+</button>
            </div></div>
        )}
        <div className="inv-field"><label htmlFor="r-note">{T('note')}</label>
          <textarea id="r-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={T('notePh')} maxLength={500} /></div>
        {state !== 'done' && <button className="inv-btn solid" type="submit" disabled={state === 'sending'}>{T('send')}</button>}
        {state === 'error' && <div className="inv-err" role="alert">{msg}</div>}
        {state === 'done' && <div className="inv-thanks" role="status">{reply === 'no' ? T('thanksNo') : T('thanksYes')}</div>}
      </form>
    </section>
  );
}

/* ---------- Falling petals, confetti and sparkles ---------- */
function Petals({ shape, colors, enabled }: { shape: 'petal' | 'confetti' | 'sparkle'; colors: string[]; enabled: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || !enabled || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    let W = 0, H = 0, raf = 0, burst = 0;
    const resize = () => { const r = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * r; cv.height = H * r; ctx.setTransform(r, 0, 0, r, 0, 0); };
    resize(); addEventListener('resize', resize);
    const mk = (top: boolean) => ({ x: Math.random() * W, y: top ? -20 : Math.random() * H, s: 4 + Math.random() * 6, vy: 0.5 + Math.random() * 1.1, ph: Math.random() * 6.28, sw: 0.4 + Math.random() * 0.9, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.04, c: colors[(Math.random() * colors.length) | 0] });
    let ps = Array.from({ length: shape === 'confetti' ? 40 : 24 }, () => mk(false));
    const base = ps.length;
    const onBurst = () => { burst = 90; };
    addEventListener('inv-burst', onBurst);
    const frame = () => {
      ctx.clearRect(0, 0, W, H);
      if (burst > 0 && ps.length < 130) { for (let i = 0; i < 3; i++) ps.push(mk(true)); burst -= 3; }
      ps = ps.filter((p, i) => {
        p.y += p.vy * (shape === 'confetti' ? 1.6 : 1); p.ph += 0.02; p.x += Math.sin(p.ph) * p.sw; p.rot += p.vr;
        if (p.y > H + 20) { if (i >= base) return false; Object.assign(p, mk(true)); }
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c; ctx.globalAlpha = 0.85;
        if (shape === 'petal') { ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, 6.283); ctx.fill(); }
        else if (shape === 'confetti') { ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); }
        else { ctx.beginPath(); ctx.moveTo(0, -p.s); ctx.lineTo(p.s * 0.25, -p.s * 0.25); ctx.lineTo(p.s, 0); ctx.lineTo(p.s * 0.25, p.s * 0.25); ctx.lineTo(0, p.s); ctx.lineTo(-p.s * 0.25, p.s * 0.25); ctx.lineTo(-p.s, 0); ctx.lineTo(-p.s * 0.25, -p.s * 0.25); ctx.closePath(); ctx.fill(); }
        ctx.restore();
        return true;
      });
      raf = requestAnimationFrame(frame);
    };
    frame();
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('inv-burst', onBurst); };
  }, [shape, colors, enabled]);
  return <canvas ref={ref} className="inv-petals" aria-hidden="true" />;
}
