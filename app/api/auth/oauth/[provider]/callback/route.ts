import { cookies } from 'next/headers';
import { buildSessionCookieHeader, safeNextPath, upsertOAuthUser } from '@/lib/auth';
import { siteUrl } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function decodeJwtPayload(jwt: string): Record<string, any> | null {
  try {
    const parts = jwt.split('.');
    if (parts.length < 2) return null;
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function resolveOrigin(req: Request): string {
  try {
    const u = new URL(req.url);
    if (u.origin && u.origin !== 'null') return u.origin.replace(/\/$/, '');
  } catch { /* fall back */ }
  return siteUrl();
}

function popupHtml(payload: { ok: boolean; next?: string; error?: string }, headers?: Headers): Response {
  const safeJson = JSON.stringify({ type: 'vikiora_oauth_done', ...payload }).replace(/</g, '\\u003c');
  const safeRedirect = JSON.stringify(
    payload.ok ? safeNextPath(payload.next, '/account') : `/login?error=${encodeURIComponent(payload.error || 'oauth_failed')}`,
  ).replace(/</g, '\\u003c');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Signing in…</title></head><body style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#fcf8f3;color:#23131b"><p>${payload.ok ? 'Signed in! Returning to Vikiora…' : 'Sign-in could not be completed. Closing…'}</p><script>try{if(window.opener){window.opener.postMessage(${safeJson},window.location.origin);window.close();}else{window.location.replace(${safeRedirect});}}catch(e){window.close();}</script></body></html>`;
  const h = headers || new Headers();
  h.set('content-type', 'text/html; charset=utf-8');
  return new Response(html, { status: 200, headers: h });
}

async function handleCallback(base: string, provider: string, code: string, state: string, appleUserJson?: string) {
  const store = await cookies();
  const expectedState = store.get('vk_oauth_state')?.value || '';

  let next = '/create';
  let popup = false;
  if (state) {
    try {
      const parsed = JSON.parse(Buffer.from(state, 'base64url').toString('utf8'));
      next = safeNextPath(parsed?.next, '/create');
      popup = Boolean(parsed?.popup);
    } catch { /* ignore */ }
  }

  const fail = (errorCode: string) =>
    popup
      ? popupHtml({ ok: false, error: errorCode })
      : Response.redirect(`${base}/login?error=${errorCode}&next=${encodeURIComponent(next)}`, 302);

  if (!code || !state || state !== expectedState) {
    return fail('oauth_state_mismatch');
  }

  try {
    if (provider === 'google') {
      const redirectUri = `${base}/api/auth/oauth/google/callback`;
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: process.env.GOOGLE_CLIENT_ID || '',
          client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      const tokenData = await tokenRes.json();
      if (!tokenRes.ok || !tokenData.access_token) {
        return fail('google_failed');
      }
      const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { authorization: `Bearer ${tokenData.access_token}` },
      });
      const profile = await profileRes.json();
      if (!profile?.sub) {
        return fail('google_failed');
      }
      const user = await upsertOAuthUser({
        provider: 'google',
        providerSub: String(profile.sub),
        email: profile.email || null,
        displayName: profile.name || profile.email?.split('@')[0] || 'Host',
        avatarUrl: profile.picture || null,
      });
      const headers = new Headers();
      headers.append('set-cookie', buildSessionCookieHeader(user.id));
      headers.append('set-cookie', 'vk_oauth_state=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
      if (popup) {
        return popupHtml({ ok: true, next }, headers);
      }
      headers.set('location', `${base}${next}`);
      return new Response(null, { status: 302, headers });
    }

    if (provider === 'apple') {
      const redirectUri = `${base}/api/auth/oauth/apple/callback`;
      const tokenRes = await fetch('https://appleid.apple.com/auth/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: process.env.APPLE_CLIENT_ID || '',
          client_secret: process.env.APPLE_CLIENT_SECRET || '',
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      const tokenData = await tokenRes.json();
      const claims = tokenData?.id_token ? decodeJwtPayload(tokenData.id_token) : null;
      if (!tokenRes.ok || !claims?.sub) {
        return Response.redirect(`${base}/login?error=apple_failed&next=${encodeURIComponent(next)}`, 302);
      }
      let appleName = '';
      if (appleUserJson) {
        try {
          const u = JSON.parse(appleUserJson);
          appleName = [u?.name?.firstName, u?.name?.lastName].filter(Boolean).join(' ').trim();
        } catch { /* ignore */ }
      }
      const user = await upsertOAuthUser({
        provider: 'apple',
        providerSub: String(claims.sub),
        email: claims.email || null,
        displayName: appleName || claims.email?.split('@')[0] || 'Host',
      });
      const headers = new Headers({ location: `${base}${next}` });
      headers.append('set-cookie', buildSessionCookieHeader(user.id));
      headers.append('set-cookie', 'vk_oauth_state=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
      return new Response(null, { status: 302, headers });
    }
  } catch {
    return Response.redirect(`${base}/login?error=oauth_failed&next=${encodeURIComponent(next)}`, 302);
  }

  return Response.redirect(`${base}/login?error=unsupported_provider`, 302);
}

export async function GET(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const { searchParams } = new URL(req.url);
  return handleCallback(resolveOrigin(req), provider, searchParams.get('code') || '', searchParams.get('state') || '');
}

export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const form = await req.formData().catch(() => null);
  return handleCallback(
    resolveOrigin(req),
    provider,
    String(form?.get('code') || ''),
    String(form?.get('state') || ''),
    form?.get('user') ? String(form.get('user')) : undefined,
  );
}
