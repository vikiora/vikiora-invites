import Link from 'next/link';
import type { GateKind, Template } from '@/lib/template-types';
import { OCCASION_LABEL } from '@/lib/templates';

const GATE_LABEL: Record<GateKind, string> = {
  seal: 'Wax Seal',
  curtain: 'Silk Curtains',
  confetti: 'Party Popper',
  envelope: 'Royal Envelope',
  boarding: 'Boarding Pass',
  doors: 'Palace Doors',
  phone: 'Lock Screen',
  reel: 'Cinema Reel',
  timeline: 'Story Timeline',
  floral: 'Floral Wreath',
  mandala: 'Gold Mandala',
};

function MiniArtwork({ tpl }: { tpl: Template }) {
  const { theme: th, sample } = tpl;
  const names = sample.names.join(' & ');
  const mono = sample.names.map((n) => n.trim()[0] ?? '').join('&');

  switch (th.gate) {
    case 'envelope':
      return (
        <div className="mini-art mini-env">
          <div className="mini-env-card" style={{ background: th.paper, color: th.accent2, borderColor: th.gold }}>
            <small>YOU ARE INVITED</small>
            <strong>{names}</strong>
          </div>
          <div className="mini-env-body" style={{ background: th.accent }} />
          <div className="mini-env-flap" style={{ background: th.accent2 }} />
          <div className="mini-env-seal">{mono}</div>
        </div>
      );
    case 'boarding':
      return (
        <div className="mini-art mini-bp" style={{ background: '#fff', color: th.ink }}>
          <div className="mini-bp-top" style={{ color: th.accent }}>
            <span>BOARDING PASS</span>
            <span>✈</span>
          </div>
          <div className="mini-bp-route">
            <span>HEARTS</span>
            <span style={{ color: th.gold }}>&rarr;</span>
            <span>FOREVER</span>
          </div>
          <div className="mini-bp-names">{names}</div>
          <div className="mini-bp-dash" />
          <div className="mini-bp-btn" style={{ background: th.accent }}>CHECK IN</div>
        </div>
      );
    case 'doors':
      return (
        <div className="mini-art mini-doors">
          <div className="mini-door mini-door-l" />
          <div className="mini-door mini-door-r" />
          <div className="mini-doors-badge">
            <span>{mono}</span>
            <strong>{names}</strong>
          </div>
        </div>
      );
    case 'phone':
      return (
        <div className="mini-art mini-phone">
          <div className="mini-phone-time">11:11</div>
          <div className="mini-phone-notif">
            <small>WEDDING INVITE</small>
            <strong>{names}</strong>
          </div>
          <div className="mini-phone-pill">Tap to unlock</div>
        </div>
      );
    case 'reel':
      return (
        <div className="mini-art mini-reel">
          <div className="mini-reel-play">&#9654;</div>
          <small>SAVE THE DATE REEL</small>
          <strong>{names}</strong>
        </div>
      );
    case 'timeline':
      return (
        <div className="mini-art mini-tl" style={{ background: th.paper, color: th.accent2, borderColor: th.gold }}>
          <small>OUR STORY</small>
          <strong>{names}</strong>
          <div className="mini-tl-dots">
            <i style={{ borderColor: th.gold }} />
            <i style={{ borderColor: th.gold }} />
            <i style={{ background: th.accent, borderColor: th.accent }} />
          </div>
          <span className="mini-tl-cta" style={{ background: th.accent2 }}>OPEN STORY</span>
        </div>
      );
    case 'floral':
      return (
        <div className="mini-art mini-floral">
          <div className="mini-wreath" />
          <small>YOU ARE INVITED</small>
          <strong>{names}</strong>
        </div>
      );
    case 'mandala':
      return (
        <div className="mini-art mini-mandala">
          <div className="mini-mandala-ring" />
          <span>{mono}</span>
          <strong>{names}</strong>
        </div>
      );
    case 'confetti':
      return (
        <div className="mini-art mini-party">
          <div className="mini-party-age" style={{ color: th.accent2 }}>{sample.age ?? 5}</div>
          <strong>{names}</strong>
          <span className="mini-party-cta" style={{ background: th.gold }}>TAP TO OPEN</span>
        </div>
      );
    case 'curtain':
      return (
        <div className="mini-art mini-curtain">
          <small>YOU ARE INVITED</small>
          <strong>{names}</strong>
          <span className="mini-curtain-ring">OPEN</span>
        </div>
      );
    default:
      return (
        <div className="mini-art mini-seal-card">
          <small>YOU ARE INVITED</small>
          <div className="mini-seal-ribbon" />
          <div className="mini-seal-dot">{mono}</div>
          <strong>{names}</strong>
        </div>
      );
  }
}

export default function TemplateCard({ tpl }: { tpl: Template }) {
  return (
    <article className="tcard">
      <Link href={`/demo/${tpl.id}`} className="tcard-stage" style={{ background: tpl.theme.gateBg }} aria-label={`Preview ${tpl.name}`}>
        <span className="tcard-badge">{GATE_LABEL[tpl.theme.gate]}</span>
        <MiniArtwork tpl={tpl} />
      </Link>
      <div className="body">
        <div className="tcard-head">
          <h3>{tpl.name}</h3>
          <span className="tcard-occ">{OCCASION_LABEL[tpl.occasion]}</span>
        </div>
        <p>{tpl.blurb}</p>
        <div className="tcard-actions">
          <Link className="btn small" href={`/demo/${tpl.id}`}>Live Demo</Link>
          <Link className="btn small primary" href={`/create?template=${tpl.id}`}>Customize</Link>
        </div>
      </div>
    </article>
  );
}
