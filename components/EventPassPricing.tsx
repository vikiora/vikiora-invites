import Link from 'next/link';
import { PLAN_ORDER, WHATSAPP_API_ADDON, planConfig } from '@/lib/plans';
import type { PlanId } from '@/lib/types';

type Props = {
  /** Landing/page mode uses links; interactive mode lets the user activate a plan in test checkout. */
  currentPlan?: PlanId;
  requiredPlan?: PlanId;
  onActivatePlan?: (planId: PlanId) => void;
  compact?: boolean;
};

export default function EventPassPricing({ currentPlan, requiredPlan, onActivatePlan, compact = false }: Props) {
  return (
    <div className={`ep-wrap ${compact ? 'ep-compact' : ''}`}>
      <div className="ep-head">
        <div className="ep-pill">One-Time Payment per Event · No Monthly Subscription</div>
        <h2>Simple Event Passes for Every Celebration</h2>
        <p className="muted" style={{ margin: '6px auto 0', maxWidth: '58ch' }}>
          Start free with full live preview. Upgrade once per event when you are ready to unlock custom photos, video, guest links, and automated WhatsApp API blasts.
        </p>
      </div>

      <div className="ep-grid">
        {PLAN_ORDER.map((id) => {
          const p = planConfig[id];
          const isCurrent = currentPlan === id;
          const isRequired = requiredPlan === id;
          return (
            <article
              key={id}
              className={`ep-card ${p.popular ? 'ep-popular' : ''} ${isRequired ? 'ep-required' : ''} ${isCurrent ? 'ep-current' : ''}`}
            >
              <div className="ep-card-top">
                <span className={`ep-tier-tag tier-${id}`}>{p.badge}</span>
                {isCurrent && <span className="ep-active-pill">Current</span>}
              </div>

              <h3>{p.name}</h3>
              <div className="ep-price-row">
                <span className="ep-price">{p.priceLabel}</span>
                <span className="ep-cadence">{p.price === 0 ? 'Forever Free' : 'One-Time'}</span>
              </div>
              <p className="ep-blurb">{p.blurb}</p>

              <div className="ep-caps">
                <span><strong>{p.maxGuests}</strong> guests</span>
                <span><strong>{p.maxPhotos}</strong> photos</span>
                <span><strong>{p.autoApiQuota}</strong> API blasts</span>
              </div>

              <ul className="ep-list">
                {p.highlights.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>

              <div className="ep-expiry">Validity: {p.expiryLabel}</div>

              <div className="ep-cta">
                {onActivatePlan ? (
                  <button
                    type="button"
                    className={`btn ${p.popular || isRequired ? 'primary' : ''}`}
                    style={{ width: '100%' }}
                    disabled={isCurrent}
                    onClick={() => onActivatePlan(id)}
                  >
                    {isCurrent ? 'Active Plan' : `Activate ${p.shortName} (Test Checkout)`}
                  </button>
                ) : (
                  <Link
                    href={`/create?plan=${id}`}
                    className={`btn ${p.popular ? 'primary' : ''}`}
                    style={{ width: '100%' }}
                  >
                    {p.price === 0 ? 'Start Free Preview' : `Choose ${p.name}`}
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Add-On Card: Extra WhatsApp API Pack */}
      <div className="ep-addon">
        <div className="ep-addon-left">
          <div className="ep-addon-badges">
            <span className="ep-tier-tag tier-gold">Add-On · {WHATSAPP_API_ADDON.badge}</span>
            <span className="muted small">For Gold &amp; Platinum pass holders</span>
          </div>
          <h3>{WHATSAPP_API_ADDON.name} — +{WHATSAPP_API_ADDON.blasts} Automated Blasts</h3>
          <p className="muted" style={{ margin: '4px 0 0', maxWidth: '62ch' }}>{WHATSAPP_API_ADDON.description}</p>
        </div>
        <div className="ep-addon-right">
          <div className="ep-price">{WHATSAPP_API_ADDON.priceLabel}</div>
          <span className="ep-cadence">One-Time Top-Up</span>
        </div>
      </div>
    </div>
  );
}
