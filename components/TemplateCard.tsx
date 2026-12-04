import Link from 'next/link';
import { OCCASION_LABEL, type TemplateMeta } from '@/lib/occasions';

export default function TemplateCard({ tpl }: { tpl: TemplateMeta }) {
  const c1 = tpl.colors[0] || '#6b1426';
  const c2 = tpl.colors[1] || '#c89b42';
  const c3 = tpl.colors[2] || '#fff8ec';
  const isFree = tpl.priceInr <= 0;

  return (
    <article className="tcard">
      <Link
        href={`/demo/${tpl.id}`}
        className="tcard-stage"
        style={{ background: `linear-gradient(150deg, ${c1}, ${c2})` }}
        aria-label={`Preview ${tpl.name}`}
      >
        <span
          className="tcard-badge"
          style={
            isFree
              ? { background: '#1f7a4d', color: '#ffffff', fontWeight: 700 }
              : { background: '#1e1612', color: '#fff8ec', fontWeight: 700, letterSpacing: '0.02em' }
          }
        >
          {isFree ? 'FREE' : `${tpl.discountPct}% OFF`}
        </span>
        <div
          className="mini-art"
          style={{
            width: 176,
            padding: '20px 14px',
            borderRadius: 14,
            background: c3,
            color: c1,
            border: `1.5px solid ${c2}`,
            boxShadow: '0 16px 32px rgba(0,0,0,.32)',
          }}
        >
          <small style={{ color: c2, opacity: 1 }}>{OCCASION_LABEL[tpl.occasion]}</small>
          <strong style={{ color: c1, marginTop: 6, fontSize: 21 }}>{tpl.name}</strong>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 12 }}>
            {tpl.colors.slice(0, 3).map((hex, i) => (
              <span
                key={`${hex}-${i}`}
                style={{
                  width: 14, height: 14, borderRadius: '50%', background: hex,
                  border: '1px solid rgba(0,0,0,.18)', display: 'inline-block',
                }}
              />
            ))}
          </div>
        </div>
      </Link>
      <div className="body">
        <div className="tcard-head">
          <h3>{tpl.name}</h3>
          <span className="tcard-occ">{OCCASION_LABEL[tpl.occasion]}</span>
        </div>
        <p>{tpl.description}</p>

        {/* Direct Base Price (Free or Original + Discounted ~60% OFF) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: 8,
            flexWrap: 'wrap',
            marginBottom: 4,
          }}
        >
          {isFree ? (
            <strong style={{ fontSize: 20, color: '#1f7a4d' }}>Free</strong>
          ) : (
            <>
              <strong style={{ fontSize: 21, color: '#23131b' }}>₹{tpl.priceInr}</strong>
              {tpl.originalPriceInr > tpl.priceInr && (
                <span className="muted" style={{ fontSize: 14, textDecoration: 'line-through' }}>
                  ₹{tpl.originalPriceInr}
                </span>
              )}
              {tpl.discountPct > 0 && (
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: 999,
                    background: '#e5f5ec',
                    color: '#1b6b43',
                  }}
                >
                  {tpl.discountPct}% OFF
                </span>
              )}
            </>
          )}
        </div>
        <div className="muted small" style={{ marginBottom: 12 }}>
          Free live preview · {tpl.includedPhotos} photos included · One-time
        </div>

        <div className="tcard-actions">
          <Link className="btn small" href={`/demo/${tpl.id}`}>Live Demo</Link>
          <Link className="btn small primary" href={`/create?template=${tpl.id}`}>Customize Free</Link>
        </div>
      </div>
    </article>
  );
}
