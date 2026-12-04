import crypto from 'crypto';
import { safeNextPath } from '@/lib/auth';
import { siteUrl } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function resolveOrigin(req: Request): string {
  try {
    const u = new URL(req.url);
    if (u.origin && u.origin !== 'null') return u.origin.replace(/\/$/, '');
  } catch { /* fall back */ }
  return siteUrl();
}

export async function GET(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const { searchParams } = new URL(req.url);
  const next = safeNextPath(searchParams.get('next'), '/create');
  const popup = searchParams.get('popup') === '1';
  const base = resolveOrigin(req);

  if (provider !== 'google' && provider !== 'apple') {
    return Response.redirect(`${base}/login?error=unsupported_provider&next=${encodeURIComponent(next)}`, 302);
  }

  const statePayload = Buffer.from(
    JSON.stringify({ n: crypto.randomBytes(12).toString('hex'), next, popup }),
    'utf8',
  ).toString('base64url');
  const secureFlag = base.startsWith('https://') ? '; Secure' : '';
  const stateCookie = `vk_oauth_state=${statePayload}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${secureFlag}`;

  if (provider === 'google') {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return Response.redirect(
        `${base}/login?error=google_not_configured&next=${encodeURIComponent(next)}`,
        302,
      );
    }
    const redirectUri = `${base}/api/auth/oauth/google/callback`;
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'openid email profile');
    url.searchParams.set('state', statePayload);
    url.searchParams.set('prompt', 'select_account');
    return new Response(null, {
      status: 302,
      headers: { location: url.toString(), 'set-cookie': stateCookie },
    });
  }

  // Apple Sign In
  const appleClientId = process.env.APPLE_CLIENT_ID;
  const appleSecret = process.env.APPLE_CLIENT_SECRET;
  if (!appleClientId || !appleSecret) {
    return Response.redirect(
      `${base}/login?error=apple_not_configured&next=${encodeURIComponent(next)}`,
      302,
    );
  }
  const redirectUri = `${base}/api/auth/oauth/apple/callback`;
  const url = new URL('https://appleid.apple.com/auth/authorize');
  url.searchParams.set('client_id', appleClientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('response_mode', 'form_post');
  url.searchParams.set('scope', 'name email');
  url.searchParams.set('state', statePayload);
  return new Response(null, {
    status: 302,
    headers: { location: url.toString(), 'set-cookie': stateCookie },
  });
}
