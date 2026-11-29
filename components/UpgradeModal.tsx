'use client';
import { planConfig } from '@/lib/plans';
import type { PlanId } from '@/lib/types';
import EventPassPricing from './EventPassPricing';

type Props = {
  open: boolean;
  currentPlan: PlanId;
  requiredPlan: PlanId;
  reason?: string;
  onClose: () => void;
  onActivatePlan: (planId: PlanId) => void;
};

export default function UpgradeModal({ open, currentPlan, requiredPlan, reason, onClose, onActivatePlan }: Props) {
  if (!open) return null;
  const cur = planConfig[currentPlan];
  const req = planConfig[requiredPlan];

  return (
    <div className="um-backdrop" role="dialog" aria-modal="true" aria-label="Upgrade Event Pass" onClick={onClose}>
      <div className="um-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="um-top">
          <div>
            <div className="eyebrow" style={{ marginBottom: 4 }}>One-Time Event Pass Upgrade</div>
            <h2 style={{ margin: 0, fontSize: 30 }}>
              {reason || `Unlock with ${req.name} (${req.priceLabel})`}
            </h2>
          </div>
          <button type="button" className="btn small" onClick={onClose} aria-label="Close upgrade modal">Close</button>
        </div>

        <div className="um-compare">
          <div className="um-col">
            <span className="um-label">Your Current Plan</span>
            <strong>{cur.name} ({cur.priceLabel})</strong>
            <p className="muted small" style={{ margin: '4px 0 0' }}>
              {cur.maxGuests} guests · {cur.maxPhotos} photos · {cur.allowVideo ? 'MP4 video included' : 'No video upload'} · {cur.autoApiQuota} API blasts
            </p>
          </div>
          <div className="um-arrow" aria-hidden="true">&rarr;</div>
          <div className="um-col um-col-hi">
            <span className="um-label">Recommended Pass</span>
            <strong>{req.name} ({req.priceLabel} One-Time)</strong>
            <p className="muted small" style={{ margin: '4px 0 0' }}>
              {req.maxGuests} guests · {req.maxPhotos} photos · {req.allowVideo ? 'Custom MP4 video unlocked' : 'No video upload'} · {req.autoApiQuota} API blasts · {req.expiryLabel}
            </p>
            <button
              type="button"
              className="btn primary small"
              style={{ marginTop: 10 }}
              onClick={() => {
                onActivatePlan(req.id);
                onClose();
              }}
            >
              Activate {req.name} (Test Checkout)
            </button>
          </div>
        </div>

        <EventPassPricing
          currentPlan={currentPlan}
          requiredPlan={requiredPlan}
          onActivatePlan={(id) => {
            onActivatePlan(id);
            onClose();
          }}
          compact
        />
      </div>
    </div>
  );
}
