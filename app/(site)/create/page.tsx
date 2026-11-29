import type { Metadata } from 'next';
import CreateForm from '@/components/CreateForm';
import { TRACKS } from '@/lib/music';
import { isPricingEnabled } from '@/lib/plans';
import { getTemplateHtmlMap, getTemplates } from '@/lib/templates';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Create your invitation', robots: { index: false } };

export default async function CreatePage({ searchParams }: { searchParams: Promise<{ template?: string; edit?: string }> }) {
  const { template, edit } = await searchParams;
  const templates = getTemplates();
  const templateHtmlById = getTemplateHtmlMap();
  const fallbackId = templates[0]?.id ?? 'royal-durbar';
  return (
    <CreateForm
      initialTemplate={template || fallbackId}
      editKey={edit}
      tracks={TRACKS}
      pricingEnabled={isPricingEnabled()}
      templates={templates}
      templateHtmlById={templateHtmlById}
    />
  );
}
