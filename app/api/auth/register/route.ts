import { one } from '@/lib/db';
import {
  buildSessionCookieHeader,
  generateLocalAuthUserId,
  hashPassword,
  normalizeEmail,
  normalizeMobile,
} from '@/lib/auth';
import { clientIp, err, rateLimit } from '@/lib/util';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  if (!rateLimit(`auth-reg:${clientIp(req)}`, 20, 3_600_000)) {
    return err('Too many sign-up attempts. Please try again later.', 429);
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return err('Invalid request body.', 400);

  const displayName = typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 120) : '';
  const rawEmail = typeof body.email === 'string' ? body.email.trim() : '';
  const rawMobile = typeof body.mobile === 'string' ? body.mobile.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (displayName.length < 2) return err('Please enter your name (at least 2 characters).', 400);
  if (password.length < 6) return err('Password must be at least 6 characters.', 400);
  if (password.length > 128) return err('Password is too long.', 400);

  const email = rawEmail ? normalizeEmail(rawEmail) : null;
  const mobile = rawMobile ? normalizeMobile(rawMobile) : null;

  if (rawEmail && !email) return err('Please enter a valid email address.', 400);
  if (rawMobile && !mobile) return err('Please enter a valid mobile number (e.g. +91 9876543210).', 400);
  if (!email && !mobile) {
    return err('Please enter either an email address or a mobile number.', 400);
  }

  if (email) {
    const dupEmail = await one<{ id: string }>(`SELECT id FROM m_user WHERE LOWER(email_address) = $1`, [email]);
    if (dupEmail) return err('An account with this email already exists. Please sign in instead.', 409);
  }
  if (mobile) {
    const dupMobile = await one<{ id: string }>(`SELECT id FROM m_user WHERE mobile_no = $1`, [mobile]);
    if (dupMobile) return err('An account with this mobile number already exists. Please sign in instead.', 409);
  }

  const provider: 'email' | 'mobile' = email ? 'email' : 'mobile';
  const authUserId = generateLocalAuthUserId(provider);
  const passwordHash = hashPassword(password);

  const inserted = await one<{
    id: string;
    auth_provider: string;
    email_address: string | null;
    mobile_no: string | null;
    display_name: string;
    country_code: string;
    preferred_language: string;
  }>(
    `INSERT INTO m_user (
       auth_user_id, auth_provider, email_address, mobile_no,
       display_name, password_hash, last_login_on
     ) VALUES ($1,$2,$3,$4,$5,$6,CURRENT_TIMESTAMP)
     RETURNING id, auth_provider, email_address, mobile_no, display_name, country_code, preferred_language`,
    [authUserId, provider, email, mobile, displayName, passwordHash],
  );

  if (!inserted) return err('Could not create account.', 500);

  return new Response(
    JSON.stringify({
      user: {
        id: String(inserted.id),
        authProvider: inserted.auth_provider,
        email: inserted.email_address,
        mobile: inserted.mobile_no,
        displayName: inserted.display_name,
        avatarUrl: null,
        countryCode: inserted.country_code,
        preferredLanguage: inserted.preferred_language,
      },
    }),
    {
      status: 201,
      headers: {
        'content-type': 'application/json',
        'set-cookie': buildSessionCookieHeader(String(inserted.id)),
      },
    },
  );
}
