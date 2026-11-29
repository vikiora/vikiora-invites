'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import type { Occasion } from '@/lib/types';
import type { Template } from '@/lib/template-types';
import { OCCASIONS } from '@/lib/templates';
import TemplateCard from './TemplateCard';

type Selection = Occasion | 'all' | null;

export default function HomeCategoryExplorer({ templates }: { templates: Template[] }) {
  const [selected, setSelected] = useState<Selection>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const pick = (next: Selection) => {
    setSelected((prev) => (prev === next ? null : next));
    if (next) {
      requestAnimationFrame(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  };

  const activeMeta = selected && selected !== 'all' ? OCCASIONS.find((o) => o.id === selected) : null;
  const visible =
    selected === 'all'
      ? templates
      : selected
        ? templates.filter((t) => t.occasion === selected)
        : [];

  return (
    <div id="occasions">
      <div className="cat-grid" role="list" aria-label="Celebration categories">
        {OCCASIONS.map((o) => {
          const count = templates.filter((t) => t.occasion === o.id).length;
          const isActive = selected === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="listitem"
              aria-expanded={isActive}
              className={`cat-card ${isActive ? 'on' : ''}`}
              onClick={() => pick(o.id)}
            >
              <div className="cat-top" style={{ background: o.bg }}>
                <span className="cat-icon" aria-hidden="true">{o.icon}</span>
                <span className="cat-hi">{o.hindiLabel}</span>
              </div>
              <div className="cat-body">
                <div className="cat-title-row">
                  <h3>{o.label}</h3>
                  <span className="cat-count">{count} {count === 1 ? 'design' : 'designs'}</span>
                </div>
                <p>{o.tagline}</p>
                <span className="cat-cta">{isActive ? 'Showing templates ↓' : 'Explore designs →'}</span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="cat-all-row">
        <button
          type="button"
          className={`btn small ${selected === 'all' ? 'primary' : ''}`}
          onClick={() => pick('all')}
        >
          {selected === 'all' ? 'Hide all templates' : `Browse all ${templates.length} templates here`}
        </button>
        <Link className="btn small" href="/templates">Open full gallery &rarr;</Link>
      </div>

      {selected && (
        <div className="cat-results" ref={resultsRef}>
          <div className="cat-results-head">
            <div>
              <div className="eyebrow">
                {activeMeta ? `${activeMeta.label} · ${activeMeta.hindiLabel}` : 'All Celebrations'}
              </div>
              <h3>
                {activeMeta ? `${activeMeta.label} Invitations` : `All ${templates.length} Invitation Designs`}
                <span className="cat-results-count"> ({visible.length})</span>
              </h3>
            </div>
            <div className="row">
              {activeMeta && (
                <Link className="btn small" href={`/templates?occasion=${activeMeta.id}`}>
                  Open in gallery &rarr;
                </Link>
              )}
              <button type="button" className="btn small" onClick={() => setSelected(null)}>
                Close
              </button>
            </div>
          </div>

          <div className="tgrid">
            {visible.map((t) => (
              <TemplateCard key={t.id} tpl={t} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
