import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import CreateForm from '@/components/CreateForm';
import { getSessionUser } from '@/lib/auth';
import { TRACKS } from '@/lib/music';
import { isPricingEnabled, normalizePlanId } from '@/lib/plans';
import { getTemplateHtmlMap, getTemplates } from '@/lib/templates';
import { getVideoTemplates } from '@/lib/video-templates';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Create your invitation', robots: { index: false } };

export default async function CreatePage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string; edit?: string; plan?: string }>;
}) {
  const { template, edit, plan } = await searchParams;
  const user = await getSessionUser();
  if (!user) {
    const qs = new URLSearchParams();
    if (template) qs.set('template', template);
    if (edit) qs.set('edit', edit);
    if (plan) qs.set('plan', plan);
    const nextUrl = qs.toString() ? `/create?${qs.toString()}` : '/create';
    redirect(`/login?next=${encodeURIComponent(nextUrl)}`);
  }

  const templates = getTemplates();
  const templateHtmlById = getTemplateHtmlMap();
  const videoTemplates = getVideoTemplates();
  const fallbackId = templates[0]?.id ?? 'royal-durbar';
  const initialPlan = plan ? normalizePlanId(plan) : 'free';
  return (
    <CreateForm
      initialTemplate={template || fallbackId}
      initialPlan={initialPlan}
      editKey={edit}
      tracks={TRACKS}
      pricingEnabled={isPricingEnabled()}
      templates={templates}
      templateHtmlById={templateHtmlById}
      videoTemplates={videoTemplates}
      initialOwnerName={user.displayName}
      initialOwnerPhone={user.mobile || ''}
    />
  );
}
