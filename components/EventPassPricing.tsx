import Link from 'next/link';
import { ADDON_CATALOG, INCLUDED_TEMPLATE_PHOTOS } from '@/lib/plans';
import type { PlanId } from '@/lib/types';

type Props = {
  /** Legacy optional props preserved for callers like UpgradeModal */
  currentPlan?: PlanId;
  requiredPlan?: PlanId;
  onActivatePlan?: (planId: PlanId) => void;
  compact?: boolean;
};

export default function EventPassPricing({ compact = false }: Props) {
  return (
    <div className={`ep-wrap ${compact ? 'ep-compact' : ''}`}>
      <div className="ep-head">
        <div className="ep-pill">Pay Per Template · No Plans or Subscriptions</div>
        <h2>Simple One-Time Pricing — Preview Free Before You Pay</h2>
        <p className="muted" style={{ margin: '6px auto 0', maxWidth: '62ch' }}>
          No Silver, Gold, or Platinum tiers to decode. Pick any design, customize your names, dates, and events with a free live preview, and pay once only for the invitation you choose.
        </p>
      </div>

      {/* 3-Step Transparent Per-Template Overview */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
          gap: 16,
          marginBottom: 22,
        }}
      >
        <article className="ep-card">
          <div className="ep-card-top">
            <span className="ep-tier-tag tier-free">Step 1 · Always Free</span>
          </div>
          <h3>Free Preview &amp; Customization</h3>
          <div className="ep-price-row">
            <span className="ep-price">₹0</span>
            <span className="ep-cadence">Before Payment</span>
          </div>
          <p className="ep-blurb">
            Try any template live with your own names, multi-day schedule, venue, and language before spending a rupee.
          </p>
          <ul className="ep-list">
            <li>Edit every detail in real time</li>
            <li>Switch between all designs freely</li>
            <li>Preview opening animation on mobile</li>
          </ul>
          <div className="ep-cta">
            <Link href="/templates" className="btn" style={{ width: '100%' }}>
              Browse Templates
            </Link>
          </div>
        </article>

        <article className="ep-card ep-popular">
          <div className="ep-card-top">
            <span className="ep-tier-tag tier-gold">Step 2 · Pay Once Per Invite</span>
          </div>
          <h3>Per-Template Price</h3>
          <div className="ep-price-row">
            <span className="ep-price">₹99 – ₹249</span>
            <span className="ep-cadence">One-Time</span>
          </div>
          <p className="ep-blurb">
            Every template displays its exact one-time price right on the card — from ₹99 birthdays to ₹199–₹249 royal wedding suites.
          </p>
          <ul className="ep-list">
            <li>Ad-free live invite &amp; unlimited general link views</li>
            <li><strong>{INCLUDED_TEMPLATE_PHOTOS} photo uploads</strong> included in base price</li>
            <li>Multi-event schedule, Google Maps, countdown &amp; music</li>
            <li>Open RSVP form &amp; Event Date + 30 days validity</li>
          </ul>
          <div className="ep-cta">
            <Link href="/create" className="btn primary" style={{ width: '100%' }}>
              Customize Free Now →
            </Link>
          </div>
        </article>

        <article className="ep-card">
          <div className="ep-card-top">
            <span className="ep-tier-tag tier-platinum">Best Value · Save ₹50</span>
          </div>
          <h3>{ADDON_CATALOG.videoBundle.name}</h3>
          <div className="ep-price-row">
            <span className="ep-price">+{ADDON_CATALOG.videoBundle.priceLabel}</span>
            <span className="ep-cadence">
              <s>₹{ADDON_CATALOG.videoBundle.regularPrice}</s> · Bundle
            </span>
          </div>
          <p className="ep-blurb">{ADDON_CATALOG.videoBundle.description}</p>
          <ul className="ep-list">
            <li>Downloadable Full HD WhatsApp video</li>
            <li>Paired with your interactive HTML invite</li>
            <li>Instant ₹{ADDON_CATALOG.videoBundle.savings} bundle discount at checkout</li>
          </ul>
          <div className="ep-cta">
            <Link href="/videos" className="btn" style={{ width: '100%' }}>
              Explore Video Invites
            </Link>
          </div>
        </article>
      </div>

      {/* Optional Add-Ons Row */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
          gap: 16,
        }}
      >
        <div className="ep-addon" style={{ marginTop: 0 }}>
          <div className="ep-addon-left">
            <div className="ep-addon-badges">
              <span className="ep-tier-tag tier-silver">{ADDON_CATALOG.extraPhotos.badge}</span>
              <span className="muted small">Optional</span>
            </div>
            <h3>{ADDON_CATALOG.extraPhotos.name} ({ADDON_CATALOG.extraPhotos.shortName})</h3>
            <p className="muted small" style={{ margin: '4px 0 0' }}>
              {ADDON_CATALOG.extraPhotos.description}
            </p>
          </div>
          <div className="ep-addon-right">
            <div className="ep-price">+{ADDON_CATALOG.extraPhotos.priceLabel}</div>
            <span className="ep-cadence">One-Time</span>
          </div>
        </div>

        <div className="ep-addon" style={{ marginTop: 0 }}>
          <div className="ep-addon-left">
            <div className="ep-addon-badges">
              <span className="ep-tier-tag tier-gold">{ADDON_CATALOG.guestList.badge}</span>
              <span className="muted small">Optional</span>
            </div>
            <h3>{ADDON_CATALOG.guestList.name}</h3>
            <p className="muted small" style={{ margin: '4px 0 0' }}>
              {ADDON_CATALOG.guestList.description}
            </p>
          </div>
          <div className="ep-addon-right">
            <div className="ep-price">+{ADDON_CATALOG.guestList.priceLabel}</div>
            <span className="ep-cadence">One-Time</span>
          </div>
        </div>
      </div>
    </div>
  );
}
