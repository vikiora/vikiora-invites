'use client';
import { useState } from 'react';
import type { Occasion } from '@/lib/types';
import type { Template } from '@/lib/template-types';
import { OCCASIONS, isOccasion } from '@/lib/templates';
import TemplateCard from './TemplateCard';

type Filter = 'all' | Occasion;

export default function TemplateGallery({ templates, initialOccasion }: { templates: Template[]; initialOccasion?: string }) {
  const [filter, setFilter] = useState<Filter>(isOccasion(initialOccasion) ? initialOccasion : 'all');
  const visible = filter === 'all' ? templates : templates.filter((t) => t.occasion === filter);

  return (
    <>
      <div className="filter-bar" role="tablist" aria-label="Filter templates by occasion">
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'all'}
          className={`filter-pill ${filter === 'all' ? 'on' : ''}`}
          onClick={() => setFilter('all')}
        >
          All Designs
          <span>{templates.length}</span>
        </button>
        {OCCASIONS.map((o) => {
          const count = templates.filter((t) => t.occasion === o.id).length;
          return (
            <button
              key={o.id}
              type="button"
              role="tab"
              aria-selected={filter === o.id}
              className={`filter-pill ${filter === o.id ? 'on' : ''}`}
              onClick={() => setFilter(o.id)}
            >
              {o.label}
              <span>{count}</span>
            </button>
          );
        })}
      </div>

      <div className="tgrid">
        {visible.map((t) => (
          <TemplateCard key={t.id} tpl={t} />
        ))}
      </div>
    </>
  );
}
