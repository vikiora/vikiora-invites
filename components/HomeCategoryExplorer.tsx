import Link from 'next/link';
import { OCCASIONS, type TemplateMeta } from '@/lib/occasions';
import { getVideoTemplates } from '@/lib/video-templates';

export default function HomeCategoryExplorer({ templates }: { templates: TemplateMeta[] }) {
  const videos = getVideoTemplates();

  return (
    <div id="occasions">
      <div className="cat-grid" role="list" aria-label="Celebration categories">
        {OCCASIONS.map((o) => {
          const htmlCount = templates.filter((t) => t.occasion === o.id).length;
          const vidCount = videos.filter((v) => v.occasion === o.id).length;
          const total = htmlCount + vidCount;
          return (
            <Link
              key={o.id}
              href={`/occasions/${o.id}`}
              role="listitem"
              className="cat-card"
              style={{ textDecoration: 'none', color: 'inherit' }}
            >
              <div className="cat-top" style={{ background: o.bg }}>
                <span className="cat-icon" aria-hidden="true">{o.icon}</span>
                <span className="cat-hi">{o.hindiLabel}</span>
              </div>
              <div className="cat-body">
                <div className="cat-title-row">
                  <h3>{o.label}</h3>
                  <span className="cat-count">
                    {total} {total === 1 ? 'design' : 'designs'}
                  </span>
                </div>
                <p>{o.tagline}</p>
                <span className="cat-cta">
                  {vidCount > 0 ? 'Simple & Video templates →' : 'Explore designs →'}
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="cat-all-row">
        <Link className="btn small primary" href="/templates">Browse all HTML templates &rarr;</Link>
        <Link className="btn small" href="/videos">Browse Video templates &rarr;</Link>
      </div>
    </div>
  );
}
