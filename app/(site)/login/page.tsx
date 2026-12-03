import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import AuthForm from '@/components/AuthForm';
import { getSessionUser, oauthProvidersStatus, safeNextPath } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Sign In — Vikiora Invites', robots: { index: false } };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const nextPath = safeNextPath(next, '/create');
  const user = await getSessionUser();
  if (user) {
    redirect(nextPath);
  }
  const providers = oauthProvidersStatus();
  return (
    <AuthForm
      nextPath={nextPath}
      initialError={error}
      googleEnabled={providers.google}
      appleEnabled={providers.apple}
    />
  );
}
