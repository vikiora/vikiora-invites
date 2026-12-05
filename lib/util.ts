import { randomBytes } from 'crypto';

export const id = (n = 12) => randomBytes(n).toString('base64url').slice(0, n);
export const secretKey = () => randomBytes(24).toString('base64url');
/** Short unguessable code used in personal guest links. */
export const guestCode = () => randomBytes(9).toString('base64url').slice(0, 10);

export function siteUrl(): string {
  const fallback = process.env.NODE_ENV === 'production' ? 'https://invites.vikiora.com' : 'http://localhost:3000';
  return (process.env.NEXT_PUBLIC_SITE_URL || fallback).replace(/\/$/, '');
}

export function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'invitation'
  );
}

/** Keeps digits only and adds India's country code to 10-digit numbers. */
export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let d = raw.replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) d = '91' + d;
  if (d.length < 11 || d.length > 15) return null;
  return d;
}

/* Small in-memory rate limiter. Fine for one server. Use Redis or a gateway rule when you run several. */
const buckets = new Map<string, { n: number; reset: number }>();
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { n: 1, reset: now + windowMs });
    if (buckets.size > 5000) for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
    return true;
  }
  b.n += 1;
  return b.n <= max;
}

export function clientIp(req: Request): string {
  const h = req.headers;
  return (h.get('cf-connecting-ip') || h.get('x-forwarded-for') || h.get('x-real-ip') || 'local').split(',')[0].trim();
}

export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}
export const err = (message: string, status = 400) => json({ error: message }, status);
