import { notFound } from 'next/navigation';
import { getInvitationByKey } from '@/lib/db';
import { buildEventTitle, isInvitationExpired } from '@/lib/expiry';
import CelebrationConcluded from '@/components/CelebrationConcluded';
import PhotoManager from '@/components/PhotoManager';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Photo Manager — Vikiora Invites', robots: { index: false } };

export default async function ManagePhotosPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const inv = await getInvitationByKey(key);
  if (!inv) notFound();

  if (isInvitationExpired(inv)) {
    return <CelebrationConcluded eventTitle={inv.event_title || buildEventTitle(inv.config)} />;
  }

  return <PhotoManager manageKey={key} />;
}
