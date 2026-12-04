import type { Metadata } from 'next';
import Link from 'next/link';
import { getTemplates } from '@/lib/templates';
import TemplateGallery from '@/components/TemplateGallery';
import AddonsSection from '@/components/AddonsSection';
import AdSlot from '@/components/AdSlot';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Invitation templates',
  description: 'Animated wedding, engagement, birthday, anniversary, housewarming and celebration invitation templates for WhatsApp in English and Hindi.',
};

export default async function Templates({ searchParams }: { searchParams: Promise<{ occasion?: string }> }) {
  const { occasion } = await searchParams;
  const templates = getTemplates();
  return (
    <>
      <div className="page-hero">
        <div className="eyebrow">Design Gallery · {templates.length} Animated Templates</div>
        <h1>Pick a design that feels like your celebration</h1>
        <p className="lead">
          Every template works in English and हिन्दी, opens with a smooth animation on Android &amp; iPhone, and adapts to your names, events, and photos.
        </p>
      </div>

      <TemplateGallery templates={templates} initialOccasion={occasion} />

      <AddonsSection />

      <div className="panel" style={{ marginTop: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <h3 style={{ marginBottom: 4 }}>Want to preview with your own names?</h3>
          <p className="muted" style={{ margin: 0 }}>Open the editor, type your details, and switch between all {templates.length} templates live.</p>
        </div>
        <Link className="btn primary" href="/create">Open Live Editor</Link>
      </div>

      <AdSlot placement="gallery" />
    </>
  );
}
