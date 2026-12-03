import { getSessionUser, oauthProvidersStatus } from '@/lib/auth';
import { json } from '@/lib/util';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  return json({ user, providers: oauthProvidersStatus() });
}
