import { ADDON_CATALOG, INCLUDED_TEMPLATE_PHOTOS } from '@/lib/plans';

export default function AddonsSection() {
  return (
    <section className="section" style={{ marginTop: 40 }} aria-label="Optional add-ons">
      <div style={{ marginBottom: 16 }}>
        <div className="eyebrow">Optional Add-Ons · Pay Only If You Need Them</div>
        <h2 style={{ margin: '4px 0 6px' }}>Upgrade any template at checkout</h2>
        <p className="muted small" style={{ margin: 0, maxWidth: '64ch' }}>
          Every template price already includes free live preview, unlimited general link views,{' '}
          <strong>{INCLUDED_TEMPLATE_PHOTOS} photo uploads</strong>, Google Maps, countdown, music, and open RSVP. Add any optional extras below while publishing:
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 14,
        }}
      >
        <div className="panel" style={{ margin: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
          <div>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span className="pill warn">{ADDON_CATALOG.videoBundle.badge}</span>
              <span style={{ fontSize: 18, fontWeight: 700 }}>
                +{ADDON_CATALOG.videoBundle.priceLabel}{' '}
                <s className="muted small" style={{ fontWeight: 400 }}>₹{ADDON_CATALOG.videoBundle.regularPrice}</s>
              </span>
            </div>
            <h3 style={{ margin: '0 0 4px', fontSize: 18 }}>{ADDON_CATALOG.videoBundle.name}</h3>
            <p className="muted small" style={{ margin: 0 }}>{ADDON_CATALOG.videoBundle.description}</p>
          </div>
        </div>

        <div className="panel" style={{ margin: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
          <div>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span className="pill">Optional</span>
              <strong style={{ fontSize: 18 }}>+{ADDON_CATALOG.guestList.priceLabel}</strong>
            </div>
            <h3 style={{ margin: '0 0 4px', fontSize: 18 }}>{ADDON_CATALOG.guestList.name}</h3>
            <p className="muted small" style={{ margin: 0 }}>{ADDON_CATALOG.guestList.description}</p>
          </div>
        </div>

        <div className="panel" style={{ margin: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
          <div>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span className="pill">Optional</span>
              <strong style={{ fontSize: 18 }}>+{ADDON_CATALOG.extraPhotos.priceLabel}</strong>
            </div>
            <h3 style={{ margin: '0 0 4px', fontSize: 18 }}>
              {ADDON_CATALOG.extraPhotos.name} ({ADDON_CATALOG.extraPhotos.shortName})
            </h3>
            <p className="muted small" style={{ margin: 0 }}>{ADDON_CATALOG.extraPhotos.description}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
