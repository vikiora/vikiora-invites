import crypto from 'crypto';
import { cookies } from 'next/headers';
import { one, q } from './db';
import { id, normalizePhone } from './util';

export const SESSION_COOKIE = 'vk_session';
const SESSION_MAX_AGE = 30 * 24 * 60 * 60; // 30 days

export type AuthUser = {
  id: string;
  authProvider: 'google' | 'apple' | 'email' | 'mobile';
  email: string | null;
  mobile: string | null;
  displayName: string;
  avatarUrl: string | null;
  countryCode: string;
  preferredLanguage: string;
};

type UserDbRow = {
  id: string;
  auth_user_id: string;
  auth_provider: string;
  email_address: string | null;
  mobile_no: string | null;
  display_name: string;
  password_hash: string | null;
  avatar_url: string | null;
  country_code: string;
  preferred_language: string;
  is_active: number;
};

function secret(): string {
  return process.env.AUTH_SECRET || process.env.CRON_SECRET || 'vikiora-local-dev-auth-secret-change-in-prod';
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored || !stored.startsWith('scrypt:')) return false;
  const parts = stored.split(':');
  if (parts.length !== 3) return false;
  const [, salt, hex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function signSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: String(userId), exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE }),
    'utf8',
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): string | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data?.uid || typeof data.exp !== 'number') return null;
    if (data.exp < Math.floor(Date.now() / 1000)) return null;
    return String(data.uid);
  } catch {
    return null;
  }
}

export function buildSessionCookieHeader(userId: string): string {
  const token = signSessionToken(userId);
  const secure = process.env.NODE_ENV === 'production' && (process.env.NEXT_PUBLIC_SITE_URL || '').startsWith('https://')
    ? '; Secure'
    : '';
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE}${secure}`;
}

export function buildClearSessionCookieHeader(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().toLowerCase();
  if (!clean || clean.length > 150) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) return null;
  return clean;
}

export function normalizeMobile(raw: unknown): string | null {
  return typeof raw === 'string' ? normalizePhone(raw) : null;
}

export function safeNextPath(raw: unknown, fallback = '/create'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (
    trimmed.startsWith('/') &&
    !trimmed.startsWith('//') &&
    !trimmed.startsWith('/\\') &&
    !trimmed.startsWith('/login') &&
    !/[<>\\]/.test(trimmed)
  ) {
    return trimmed;
  }
  return fallback;
}

function mapUser(row: UserDbRow): AuthUser {
  return {
    id: String(row.id),
    authProvider: (row.auth_provider as AuthUser['authProvider']) || 'email',
    email: row.email_address,
    mobile: row.mobile_no,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    countryCode: row.country_code || 'IN',
    preferredLanguage: row.preferred_language || 'en',
  };
}

export async function getUserById(userId: string): Promise<AuthUser | null> {
  const row = await one<UserDbRow>(
    `SELECT id, auth_user_id, auth_provider, email_address, mobile_no, display_name,
            password_hash, avatar_url, country_code, preferred_language, is_active
       FROM m_user
      WHERE id = $1 AND is_active = 1`,
    [userId],
  );
  return row ? mapUser(row) : null;
}

export async function getSessionUser(): Promise<AuthUser | null> {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    const uid = verifySessionToken(token);
    if (!uid) return null;
    return await getUserById(uid);
  } catch {
    return null;
  }
}

export async function findUserForLogin(identifier: string): Promise<UserDbRow | null> {
  const trimmed = identifier.trim();
  if (!trimmed) return null;
  if (trimmed.includes('@')) {
    const email = normalizeEmail(trimmed);
    if (!email) return null;
    return one<UserDbRow>(
      `SELECT id, auth_user_id, auth_provider, email_address, mobile_no, display_name,
              password_hash, avatar_url, country_code, preferred_language, is_active
         FROM m_user
        WHERE LOWER(email_address) = $1 AND is_active = 1`,
      [email],
    );
  }
  const mobile = normalizeMobile(trimmed);
  if (!mobile) return null;
  return one<UserDbRow>(
    `SELECT id, auth_user_id, auth_provider, email_address, mobile_no, display_name,
            password_hash, avatar_url, country_code, preferred_language, is_active
       FROM m_user
      WHERE mobile_no = $1 AND is_active = 1`,
    [mobile],
  );
}

export async function upsertOAuthUser(input: {
  provider: 'google' | 'apple';
  providerSub: string;
  email: string | null;
  displayName: string;
  avatarUrl?: string | null;
}): Promise<AuthUser> {
  const authUserId = `${input.provider}:${input.providerSub}`;
  const cleanEmail = normalizeEmail(input.email);
  const name = (input.displayName || cleanEmail?.split('@')[0] || 'Host').trim().slice(0, 120);

  let existing = await one<UserDbRow>(
    `SELECT id, auth_user_id, auth_provider, email_address, mobile_no, display_name,
            password_hash, avatar_url, country_code, preferred_language, is_active
       FROM m_user
      WHERE auth_user_id = $1`,
    [authUserId],
  );
  if (!existing && cleanEmail) {
    existing = await one<UserDbRow>(
      `SELECT id, auth_user_id, auth_provider, email_address, mobile_no, display_name,
              password_hash, avatar_url, country_code, preferred_language, is_active
         FROM m_user
        WHERE LOWER(email_address) = $1 AND is_active = 1`,
      [cleanEmail],
    );
  }

  if (existing) {
    const updated = await one<UserDbRow>(
      `UPDATE m_user
          SET display_name = COALESCE(NULLIF($2, ''), display_name),
              avatar_url = COALESCE($3, avatar_url),
              has_verified_email = CASE WHEN $4::text IS NOT NULL THEN 1 ELSE has_verified_email END,
              last_login_on = CURRENT_TIMESTAMP,
              updated_on = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING id, auth_user_id, auth_provider, email_address, mobile_no, display_name,
                  password_hash, avatar_url, country_code, preferred_language, is_active`,
      [existing.id, name, input.avatarUrl || null, cleanEmail],
    );
    return mapUser(updated || existing);
  }

  const inserted = await one<UserDbRow>(
    `INSERT INTO m_user (
       auth_user_id, auth_provider, email_address, has_verified_email,
       display_name, avatar_url, last_login_on
     ) VALUES ($1,$2,$3,$4,$5,$6,CURRENT_TIMESTAMP)
     RETURNING id, auth_user_id, auth_provider, email_address, mobile_no, display_name,
               password_hash, avatar_url, country_code, preferred_language, is_active`,
    [authUserId, input.provider, cleanEmail, cleanEmail ? 1 : 0, name, input.avatarUrl || null],
  );
  if (!inserted) throw new Error('Could not create user profile.');
  return mapUser(inserted);
}

export async function touchUserLogin(userId: string): Promise<void> {
  await q(`UPDATE m_user SET last_login_on = CURRENT_TIMESTAMP WHERE id = $1`, [userId]).catch(() => {});
}

export function oauthProvidersStatus() {
  return {
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    apple: Boolean(process.env.APPLE_CLIENT_ID && process.env.APPLE_CLIENT_SECRET),
  };
}

export function generateLocalAuthUserId(prefix: 'email' | 'mobile'): string {
  return `${prefix}:${id(18)}`;
}
