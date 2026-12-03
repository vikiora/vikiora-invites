import {
  buildSessionCookieHeader,
  findUserForLogin,
  touchUserLogin,
  verifyPassword,
} from '@/lib/auth';
import { clientIp, err, rateLimit } from '@/lib/util';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  if (!rateLimit(`auth-login:${clientIp(req)}`, 30, 900_000)) {
    return err('Too many login attempts. Please wait a few minutes.', 429);
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return err('Invalid request body.', 400);

  const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!identifier) return err('Please enter your email address or mobile number.', 400);
  if (!password) return err('Please enter your password.', 400);

  const user = await findUserForLogin(identifier);
  if (!user) {
    return err('No account found with that email or mobile number.', 401);
  }
  if (!user.password_hash) {
    return err(`This account was created with ${user.auth_provider}. Please sign in with ${user.auth_provider}.`, 401);
  }
  if (!verifyPassword(password, user.password_hash)) {
    return err('Incorrect password. Please try again.', 401);
  }

  await touchUserLogin(String(user.id));

  return new Response(
    JSON.stringify({
      user: {
        id: String(user.id),
        authProvider: user.auth_provider,
        email: user.email_address,
        mobile: user.mobile_no,
        displayName: user.display_name,
        avatarUrl: user.avatar_url,
        countryCode: user.country_code,
        preferredLanguage: user.preferred_language,
      },
    }),
    {
      status: 200,
      headers: {
        'content-type': 'application/json',
        'set-cookie': buildSessionCookieHeader(String(user.id)),
      },
    },
  );
}
