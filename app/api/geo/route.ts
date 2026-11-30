import { NextResponse } from 'next/server';
import {
  DEFAULT_COUNTRY,
  getCountry,
  isValidCountryCode,
} from '@/lib/locale-registry';

export const dynamic = 'force-dynamic';

type GeoCacheEntry = { country: string; detected: boolean; source: string; exp: number };
const geoCache = new Map<string, GeoCacheEntry>();
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

function clientIp(req: Request): string {
  const cf = req.headers.get('cf-connecting-ip');
  if (cf) return cf.trim();
  const xff = req.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return '';
}

function isPrivateIp(ip: string): boolean {
  if (!ip) return true;
  return (
    ip === '127.0.0.1' ||
    ip === '::1' ||
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    ip.startsWith('172.16.') ||
    ip.startsWith('fc') ||
    ip.startsWith('fd')
  );
}

/**
 * Non-blocking, privacy-preserving IP country detection proxy.
 * - Detects approximate country ONLY (never requests browser location/GPS).
 * - Prefers hosting-provider edge headers (Cloudflare cf-ipcountry, Vercel, CloudFront).
 * - Falls back to external IP geolocation API (with server-side secret & 1-hour cache).
 * - Never blocks or fails the app: gracefully returns neutral fallback on error.
 */
export async function GET(req: Request) {
  // 1. Check edge/hosting-provider geolocation headers (zero external API latency)
  const headerCandidates: Array<[string, string | null]> = [
    ['cloudflare', req.headers.get('cf-ipcountry')],
    ['vercel', req.headers.get('x-vercel-ip-country')],
    ['cloudfront', req.headers.get('cloudfront-viewer-country')],
    ['override', req.headers.get('x-geo-country')],
  ];

  for (const [source, raw] of headerCandidates) {
    if (raw && raw !== 'XX' && raw !== 'T1' && isValidCountryCode(raw)) {
      const meta = getCountry(raw);
      return NextResponse.json(
        {
          country: meta.code,
          countryName: meta.name,
          flag: meta.flag,
          detected: true,
          source,
        },
        { headers: { 'Cache-Control': 'private, max-age=3600' } },
      );
    }
  }

  // 2. Check in-memory cache by IP
  const ip = clientIp(req);
  const cacheKey = ip || 'self';
  const now = Date.now();
  const cached = geoCache.get(cacheKey);
  if (cached && cached.exp > now) {
    const meta = getCountry(cached.country);
    return NextResponse.json(
      {
        country: meta.code,
        countryName: meta.name,
        flag: meta.flag,
        detected: cached.detected,
        source: `${cached.source}:cache`,
      },
      { headers: { 'Cache-Control': 'private, max-age=3600' } },
    );
  }

  // 3. External IP geolocation API (server-side proxy so secrets stay off frontend)
  if (process.env.GEO_API_DISABLED !== 'true') {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      let detectedCode = '';
      let source = 'ip-api';

      try {
        if (process.env.IPINFO_TOKEN) {
          const ipPart = !isPrivateIp(ip) ? `${encodeURIComponent(ip)}/` : '';
          const r = await fetch(`https://ipinfo.io/${ipPart}country?token=${encodeURIComponent(process.env.IPINFO_TOKEN)}`, {
            signal: controller.signal,
            cache: 'no-store',
          });
          if (r.ok) {
            detectedCode = (await r.text()).trim().toUpperCase();
            source = 'ipinfo';
          }
        } else {
          const baseUrl = process.env.GEO_API_URL || 'https://ipapi.co';
          const path = !isPrivateIp(ip) ? `/${encodeURIComponent(ip)}/country/` : '/country/';
          const r = await fetch(`${baseUrl.replace(/\/$/, '')}${path}`, {
            signal: controller.signal,
            headers: { 'User-Agent': 'VikioraInvites/1.0' },
            cache: 'no-store',
          });
          if (r.ok) {
            detectedCode = (await r.text()).trim().toUpperCase();
            source = 'ipapi';
          }
        }
      } finally {
        clearTimeout(timer);
      }

      if (isValidCountryCode(detectedCode)) {
        geoCache.set(cacheKey, { country: detectedCode, detected: true, source, exp: now + CACHE_TTL_MS });
        const meta = getCountry(detectedCode);
        return NextResponse.json(
          {
            country: meta.code,
            countryName: meta.name,
            flag: meta.flag,
            detected: true,
            source,
          },
          { headers: { 'Cache-Control': 'private, max-age=3600' } },
        );
      }
    } catch {
      // Graceful fallback below — never block or error the visitor
    }
  }

  // 4. Graceful fallback
  const fallbackCode = isValidCountryCode(process.env.DEFAULT_FALLBACK_COUNTRY)
    ? process.env.DEFAULT_FALLBACK_COUNTRY!.toUpperCase()
    : DEFAULT_COUNTRY;
  const fallback = getCountry(fallbackCode);
  geoCache.set(cacheKey, { country: fallback.code, detected: false, source: 'fallback', exp: now + 300_000 });

  return NextResponse.json(
    {
      country: fallback.code,
      countryName: fallback.name,
      flag: fallback.flag,
      detected: false,
      source: 'fallback',
    },
    { headers: { 'Cache-Control': 'private, max-age=300' } },
  );
}
