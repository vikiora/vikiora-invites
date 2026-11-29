import type { Metadata } from 'next';
import Link from 'next/link';
import { PLANS, PLAN_ORDER, SENDING_ADDON_NOTE, isPricingEnabled, planPrice } from '@/lib/plans';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Plans & features', description: 'Create and share digital invitations on WhatsApp.' };

export default function Pricing() {
  const pricingOn = isPricingEnabled();
  const feat = (id: (typeof PLAN_ORDER)[number]) => {
    const p = PLANS[id];
    return [
      p.ads ? 'Our watermark and an ad' : 'No ads or watermark',
      `${p.maxPhotos} photos`,
      p.maxEvents > 1 ? `Up to ${p.maxEvents} events` : '1 event',
      p.rsvp ? 'RSVP, countdown, map, calendar' : 'Countdown, map, calendar',
      p.maxGuests ? `Guest list up to ${p.maxGuests}` : 'Shared link only',
      p.personalLinks ? 'Personal link per guest and who-opened list' : null,
      p.video ? 'Music and one uploaded video' : null,
    ].filter(Boolean) as string[];
  };

  if (!pricingOn) {
    return (
      <>
        <h1>Features</h1>
        <p className="lead">All invitation features are currently open at no cost while we are in early access.</p>
        <div className="panel">
          <h3>Included with every invitation</h3>
          <ul>
            {feat('family').map((f) => <li key={f}>{f}</li>)}
          </ul>
        </div>
        <div className="panel">
          <h3>Sending on WhatsApp</h3>
          <p className="muted" style={{ margin: 0 }}>{SENDING_ADDON_NOTE}</p>
        </div>
        <p><Link className="btn primary" href="/templates">Choose a template</Link></p>
      </>
    );
  }

  const birthdayBasic = planPrice('basic', 'birthday');
  return (
    <>
      <h1>Pricing</h1>
      <p className="lead">Create and preview for free. Pay once per invitation, by UPI, when you are ready to send.</p>
      <div className="plans">
        {PLAN_ORDER.map((id) => (
          <div className={`plan ${id === 'personal' ? 'hot' : ''}`} key={id}>
            <b>{PLANS[id].name}</b>
            <div className="price">
              {PLANS[id].price === 0 ? 'Free' : `₹${PLANS[id].price}`}
              {id === 'basic' && birthdayBasic !== PLANS.basic.price && <small> (₹{birthdayBasic} for birthdays)</small>}
            </div>
            <ul>{feat(id).map((f) => <li key={f}>{f}</li>)}</ul>
          </div>
        ))}
      </div>
      <div className="panel">
        <h3>Sending for you</h3>
        <p className="muted" style={{ margin: 0 }}>{SENDING_ADDON_NOTE}</p>
      </div>
      <p><Link className="btn primary" href="/templates">Choose a template</Link></p>
    </>
  );
}
