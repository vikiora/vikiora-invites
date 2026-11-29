import type { Metadata } from 'next';
import CreateForm from '@/components/CreateForm';
import { TRACKS } from '@/lib/music';
import { isPricingEnabled } from '@/lib/plans';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Create your invitation', robots: { index: false } };

export default async function CreatePage({ searchParams }: { searchParams: Promise<{ template?: string; edit?: string }> }) {
  const { template, edit } = await searchParams;
  return <CreateForm initialTemplate={template || 'royal-rose'} editKey={edit} tracks={TRACKS} pricingEnabled={isPricingEnabled()} />;
}
