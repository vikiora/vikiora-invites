import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getVideoTemplate, getVideoTemplates } from '@/lib/video-templates';
import { getTemplates } from '@/lib/templates';
import { paymentMode } from '@/lib/payments';
import VideoInviteStudio from '@/components/VideoInviteStudio';

export function generateStaticParams() {
  return getVideoTemplates().map((v) => ({ id: v.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const v = getVideoTemplate((await params).id);
  return v ? { title: `${v.name} — Video Invitation Studio`, description: v.description } : {};
}

export default async function VideoStudioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tpl = getVideoTemplate(id);
  if (!tpl) notFound();
  const htmlTemplates = getTemplates();

  return (
    <VideoInviteStudio
      template={tpl}
      htmlTemplates={htmlTemplates}
      paymentMode={paymentMode()}
    />
  );
}
