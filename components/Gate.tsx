'use client';
import './gates.css';
import type { GateKind, Theme } from '@/lib/template-types';
import type { Dict } from '@/lib/i18n';

export type GatePhase = 'closed' | 'opening' | 'done';

type Props = {
  kind: GateKind;
  theme: Theme;
  phase: GatePhase;
  onOpen: () => void;
  title: string;
  mono: string;
  age?: number;
  dateShort: string;
  venueName: string;
  guestName?: string;
  T: (k: keyof Dict, v?: Record<string, string | number>) => string;
};

/** Duration in ms for the opening animation before the gate unmounts. */
export const GATE_DURATION_MS: Record<GateKind, number> = {
  seal: 900,
  curtain: 1050,
  confetti: 850,
  envelope: 1150,
  boarding: 950,
  doors: 1150,
  phone: 850,
  reel: 900,
  timeline: 900,
  floral: 950,
  mandala: 1000,
};

export default function Gate({ kind, theme, phase, onOpen, title, mono, age, dateShort, venueName, guestName, T }: Props) {
  if (phase === 'done') return null;
  const opening = phase === 'opening';

  return (
    <button
      type="button"
      className={`inv-gate gate-${kind} ${opening ? 'opening' : ''}`}
      onClick={phase === 'closed' ? onOpen : undefined}
      aria-label={T('tapToOpen')}
      style={{ background: theme.gateBg, ['--curtain' as string]: theme.accent2 }}
    >
      {kind === 'seal' && (
        <>
          <div className="gate-card">
            <div className="gate-top">{T('youAreInvited')}</div>
            <div className="gate-seal">{mono}</div>
            <div className="gate-names">{title}</div>
          </div>
          <div className="gate-tap">{T('tapToOpen')}</div>
        </>
      )}

      {kind === 'curtain' && (
        <>
          <div className="curtain-l" />
          <div className="curtain-r" />
          <div className="curtain-mid">
            <div className="eyebrow">{T('youAreInvited')}</div>
            <div className="nm">{title}</div>
            <div className="ring">{T('openWord')}</div>
          </div>
        </>
      )}

      {kind === 'confetti' && (
        <div className="party-mid">
          <div className="eyebrow" style={{ color: '#fff' }}>{T('youAreInvited')}</div>
          <div className="nm">{title}</div>
          {age ? <div className="age">{age}</div> : null}
          <div className="btn-pop">{T('tapToOpen')}</div>
        </div>
      )}

      {kind === 'envelope' && (
        <>
          <div className="env-wrap">
            <div className="env-card">
              <div className="env-card-eyebrow">{T('youAreInvited')}</div>
              <div className="env-card-names">{title}</div>
              <div className="env-card-date">{dateShort}</div>
            </div>
            <div className="env-body" />
            <div className="env-flap" />
            <div className="env-seal">{mono}</div>
          </div>
          <div className="gate-tap">{T('envelopeCta')}</div>
        </>
      )}

      {kind === 'boarding' && (
        <div className="bp-wrap">
          <div className="bp-main">
            <div className="bp-head">
              <span>{T('boardingTitle')}</span>
              <span className="bp-plane" aria-hidden="true">✈</span>
            </div>
            <div className="bp-route">
              <div>
                <small>{T('boardingFromLabel')}</small>
                <strong>{T('boardingFrom')}</strong>
              </div>
              <span className="bp-arrow" aria-hidden="true">&rarr;</span>
              <div>
                <small>{T('boardingToLabel')}</small>
                <strong>{T('boardingTo')}</strong>
              </div>
            </div>
            <div className="bp-names">{title}</div>
            <div className="bp-meta">
              <span>{dateShort}</span>
              <span>{venueName}</span>
            </div>
          </div>
          <div className="bp-perf" aria-hidden="true" />
          <div className="bp-stub">
            <div className="bp-seat">{guestName || T('boardingSeat')}</div>
            <div className="bp-cta">{T('boardingCta')}</div>
          </div>
        </div>
      )}

      {kind === 'doors' && (
        <>
          <div className="doors-stage">
            <div className="doors-glow">
              <div className="doors-glow-eyebrow">{T('youAreInvited')}</div>
              <div className="doors-glow-names">{title}</div>
            </div>
            <div className="door door-l">
              <div className="door-arch" />
              <div className="door-knob" />
            </div>
            <div className="door door-r">
              <div className="door-arch" />
              <div className="door-knob" />
            </div>
            <div className="doors-badge">
              <div className="doors-badge-mono">{mono}</div>
              <div className="doors-badge-names">{title}</div>
            </div>
          </div>
          <div className="gate-tap">{T('doorsCta')}</div>
        </>
      )}

      {kind === 'phone' && (
        <div className="phone-wrap">
          <div className="phone-top">
            <div className="phone-date">{dateShort}</div>
            <div className="phone-time">11:11</div>
          </div>
          <div className="phone-notif">
            <div className="phone-notif-head">
              <span className="phone-dot" />
              <span>{T('phoneNotifApp')}</span>
              <span className="phone-now">{T('phoneNow')}</span>
            </div>
            <div className="phone-notif-title">{title}</div>
            <div className="phone-notif-sub">
              {guestName ? T('dear', { name: guestName }) : T('youAreInvited')} · {venueName}
            </div>
          </div>
          <div className="phone-pill">{T('phoneSlide')}</div>
        </div>
      )}

      {kind === 'reel' && (
        <>
          <div className="reel-frame">
            <div className="reel-holes reel-holes-l" aria-hidden="true" />
            <div className="reel-holes reel-holes-r" aria-hidden="true" />
            <div className="reel-inner">
              <div className="reel-eyebrow">{T('reelEyebrow')}</div>
              <div className="reel-play" aria-hidden="true">&#9654;</div>
              <div className="reel-names">{title}</div>
              <div className="reel-date">{dateShort}</div>
            </div>
          </div>
          <div className="gate-tap">{T('reelCta')}</div>
        </>
      )}

      {kind === 'timeline' && (
        <>
          <div className="tl-card">
            <div className="tl-eyebrow">{T('youAreInvited')}</div>
            <div className="tl-names">{title}</div>
            <div className="tl-line" aria-hidden="true">
              <div className="tl-node"><i /><span>{T('timelineStep1')}</span></div>
              <div className="tl-node"><i /><span>{T('timelineStep2')}</span></div>
              <div className="tl-node on"><i /><span>{T('timelineStep3')}</span></div>
            </div>
            <div className="tl-date">{dateShort} · {venueName}</div>
            <div className="tl-cta">{T('timelineCta')}</div>
          </div>
        </>
      )}

      {kind === 'floral' && (
        <>
          <div className="floral-wrap">
            <svg className="floral-wreath" viewBox="0 0 260 260" fill="none" aria-hidden="true">
              <circle cx="130" cy="130" r="106" stroke="#f2cf88" strokeWidth="1.2" strokeDasharray="4 6" opacity=".8" />
              <circle cx="130" cy="130" r="98" stroke="#a3cfa8" strokeWidth="1.5" opacity=".7" />
              <g fill="#f7b7a3" opacity=".9">
                <ellipse cx="130" cy="24" rx="12" ry="6" />
                <ellipse cx="130" cy="236" rx="12" ry="6" />
                <ellipse cx="24" cy="130" rx="6" ry="12" />
                <ellipse cx="236" cy="130" rx="6" ry="12" />
              </g>
              <g fill="#a3cfa8" opacity=".85">
                <ellipse cx="56" cy="56" rx="12" ry="5" transform="rotate(-45 56 56)" />
                <ellipse cx="204" cy="56" rx="12" ry="5" transform="rotate(45 204 56)" />
                <ellipse cx="56" cy="204" rx="12" ry="5" transform="rotate(45 56 204)" />
                <ellipse cx="204" cy="204" rx="12" ry="5" transform="rotate(-45 204 204)" />
              </g>
            </svg>
            <div className="floral-mid">
              <div className="floral-eyebrow">{T('youAreInvited')}</div>
              <div className="floral-names">{title}</div>
              <div className="floral-date">{dateShort}</div>
            </div>
          </div>
          <div className="gate-tap">{T('floralCta')}</div>
        </>
      )}

      {kind === 'mandala' && (
        <>
          <div className="mandala-wrap">
            <svg className="mandala-svg" viewBox="0 0 260 260" fill="none" aria-hidden="true">
              <circle cx="130" cy="130" r="118" stroke="#e8be63" strokeWidth="1" opacity=".55" />
              <circle cx="130" cy="130" r="98" stroke="#e8be63" strokeWidth="1.2" strokeDasharray="3 5" opacity=".8" />
              <circle cx="130" cy="130" r="76" stroke="#f7df9d" strokeWidth="1" opacity=".6" />
              <g stroke="#e8be63" strokeWidth="1.1" opacity=".75">
                <polygon points="130,14 146,56 130,72 114,56" />
                <polygon points="130,246 146,204 130,188 114,204" />
                <polygon points="14,130 56,114 72,130 56,146" />
                <polygon points="246,130 204,114 188,130 204,146" />
                <polygon points="48,48 86,66 86,86 66,86" />
                <polygon points="212,48 174,66 174,86 194,86" />
                <polygon points="48,212 86,194 86,174 66,174" />
                <polygon points="212,212 174,194 174,174 194,174" />
              </g>
            </svg>
            <div className="mandala-mid">
              <div className="mandala-mono">{mono}</div>
              <div className="mandala-names">{title}</div>
              <div className="mandala-date">{dateShort}</div>
            </div>
          </div>
          <div className="gate-tap">{T('mandalaCta')}</div>
        </>
      )}
    </button>
  );
}
