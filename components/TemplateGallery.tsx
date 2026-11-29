'use client';
import { useState } from 'react';
import type { Occasion } from '@/lib/types';
import type { Template } from '@/lib/template-types';
import { OCCASION_LABEL } from '@/lib/templates';
import TemplateCard from './TemplateCard';

type Filter = 'all' | Occasion;

export default function TemplateGallery({ templates }: { templates: Template[] }) {
  const [filter, setFilter] = useState<Filter>('all');
  const counts: Record<Filter, number> = {
    all: templates.length,
    wedding: templates.filter((t) => t.occasion === 'wedding').length,
    birthday: templates.filter((t) => t.occasion === 'birthday').length,
    anniversary: templates.filter((t) => t.occasion === 'anniversary').length,
  };
  const visible = filter === 'all' ? templates : templates.filter((t) => t.occasion === filter);

  return (
    <>
      <div className="filter-bar" role="tablist" aria-label="Filter templates by occasion">
        {(['all', 'wedding', 'birthday', 'anniversary'] as const).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={filter === key}
            className={`filter-pill ${filter === key ? 'on' : ''}`}
            onClick={() => setFilter(key)}
          >
            {key === 'all' ? 'All Designs' : OCCASION_LABEL[key]}
            <span>{counts[key]}</span>
          </button>
        ))}
      </div>

      <div className="tgrid">
        {visible.map((t) => (
          <TemplateCard key={t.id} tpl={t} />
        ))}
      </div>
    </>
  );
}
