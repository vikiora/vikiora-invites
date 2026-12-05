import { DICT, getDict, type Dict } from './i18n';
import type { EventItem, GuestView, InviteConfig, PlanId } from './types';
import { PLANS } from './plans';
import { isCoupleOccasion } from './occasions';
import { buildTemplateLocaleContract } from './locale-registry';

/** Strict HTML entity escaping for every customer-supplied text string. */
export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Validates URL attributes (images, video, Google Maps) to block javascript:/data: XSS. */
export function sanitizeUrl(raw: string | null | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (/^(https?:\/\/|\/(?!\/))/i.test(trimmed)) return escapeHtml(trimmed);
  return '';
}

function firstGrapheme(s: string): string {
  const t = s.trim();
  if (!t) return '';
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    const first = seg.segment(t)[Symbol.iterator]().next().value;
    if (first?.segment) return first.segment;
  }
  return Array.from(t)[0] ?? '';
}

export type CompileOptions = {
  config: InviteConfig;
  plan: PlanId;
  guest?: GuestView;
  preview?: boolean;
  skipGate?: boolean;
};

type ScalarMap = Record<string, string>;

/**
 * Compiles a standalone HTML template file with customer data.
 * Supports:
 * - {{key}} and {{key|Default Value}}
 * - {{t.labelKey}} (EN / HI localization)
 * - {{#if key}} ... {{/if}} (including nested & inside loops)
 * - {{#each events}} ... {{/each}} and {{#each photos}} ... {{/each}}
 * - Preserves <div data-slot="rsvp|calendar|ad"></div> mount points
 */
export function compileTemplate(rawHtml: string, opts: CompileOptions): string {
  const { config, plan: planId, guest, preview = false, skipGate = false } = opts;
  const plan = PLANS[planId] ?? PLANS.free;
  const contract = buildTemplateLocaleContract(config.country || 'IN', config.language);
  const lang = contract.language;
  const dict: Dict = getDict(lang);
  const loc = config.locale || contract.locale;
  const tz = config.country ? contract.timeZone : 'Asia/Kolkata';

  // Strip the top metadata comment block before rendering
  let html = rawHtml.replace(/^\s*<!--[\s\S]*?-->\s*/, '');

  // Date & time formatting using the resolved locale and timezone
  const dt = config.dateTime ? new Date(config.dateTime) : null;
  const validDt = dt && !Number.isNaN(dt.getTime()) ? dt : null;
  const fmt = (o: Intl.DateTimeFormatOptions) => {
    if (!validDt) return '';
    try {
      return new Intl.DateTimeFormat(loc, { timeZone: tz, ...o }).format(validDt);
    } catch {
      return new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...o }).format(validDt);
    }
  };

  const name1 = (config.names[0] ?? '').trim();
  const name2 = (config.names[1] ?? '').trim();
  const couple = isCoupleOccasion(config.occasion);
  const cleanNames = couple ? [name1, name2].filter(Boolean) : [name1].filter(Boolean);
  const namesJoined = cleanNames.join(' & ');
  const initials = cleanNames.map(firstGrapheme).filter(Boolean).join('&');

  const venueName = (config.venue?.name ?? '').trim();
  const venueAddr = (config.venue?.address ?? '').trim();
  const mapQuery = (config.venue?.mapQuery || `${venueName} ${venueAddr}`).trim();
  const mapLink = mapQuery
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`
    : '';

  const events: EventItem[] = (config.events ?? []).slice(0, plan.maxEvents).filter((e) => e.name?.trim());
  const photos = (config.photos ?? [])
    .slice(0, plan.maxPhotos)
    .map((u) => ({
      full: sanitizeUrl(u),
      small: sanitizeUrl(u.replace('-1600.webp', '-800.webp')),
    }))
    .filter((p) => p.full);

  const videoUrl = plan.video && config.video ? sanitizeUrl(config.video) : '';
  const personalGuest = guest && plan.personalLinks ? guest.name.trim() : '';

  const scalars: ScalarMap = {
    name1: escapeHtml(name1),
    name2: escapeHtml(name2),
    names: escapeHtml(namesJoined),
    initials: escapeHtml(initials),
    age: config.age ? escapeHtml(String(config.age)) : '',
    date: escapeHtml(fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })),
    dateShort: escapeHtml(fmt({ day: 'numeric', month: 'short', year: 'numeric' })),
    time: escapeHtml(fmt({ hour: 'numeric', minute: '2-digit' })),
    dateTimeIso: validDt ? escapeHtml(validDt.toISOString()) : '',
    venue: escapeHtml(venueName),
    address: escapeHtml(venueAddr),
    mapLink: sanitizeUrl(mapLink),
    parent1: escapeHtml((config.parents?.[0] ?? '').trim()),
    parent2: escapeHtml((config.parents?.[1] ?? '').trim()),
    hostLine: escapeHtml((config.hostLine ?? '').trim()),
    closingLine: escapeHtml((config.closingLine ?? '').trim()),
    hashtag: escapeHtml((config.hashtag ?? '').trim()),
    guestName: escapeHtml(personalGuest),
    video: videoUrl,
    lang: escapeHtml(lang),
    locale: escapeHtml(loc),
    dir: contract.dir,
    country: escapeHtml(contract.country),
  };

  const isTruthy = (key: string, scope: ScalarMap): boolean => {
    if (key === 'events') return events.length > 0;
    if (key === 'photos') return photos.length > 0;
    if (key === 'video') return Boolean(videoUrl);
    if (key === 'guestName') return Boolean(personalGuest);
    if (key === 'isCouple') return couple;
    if (key === 'isHi') return lang === 'hi';
    return Boolean(scope[key]);
  };

  const resolveTokens = (chunk: string, scope: ScalarMap): string => {
    // 1. Resolve localization tokens {{t.key}}
    let out = chunk.replace(/\{\{\s*t\.([a-zA-Z0-9_]+)\s*\}\}/g, (_m, k: string) => {
      const val = (dict as Record<string, string>)[k] ?? (DICT.en as Record<string, string>)[k] ?? '';
      return escapeHtml(val);
    });

    // 2. Resolve {{key}} and {{key|Fallback}}
    out = out.replace(/\{\{\s*([a-zA-Z0-9_]+)(?:\|([^}]*))?\s*\}\}/g, (_m, key: string, fallback?: string) => {
      const val = scope[key];
      if (val) return val;
      if (fallback !== undefined) return escapeHtml(fallback.trim());
      return '';
    });

    return out;
  };

  const resolveConditionals = (chunk: string, scope: ScalarMap): string => {
    let out = chunk;
    // Process innermost {{#if key}}...{{/if}} first so nested conditionals work cleanly
    const re = /\{\{#if\s+([a-zA-Z0-9_]+)\s*\}\}((?:(?!\{\{#if\s)[\s\S])*?)\{\{\/if\}\}/g;
    let guard = 0;
    while (re.test(out) && guard < 20) {
      guard++;
      out = out.replace(re, (_m, key: string, inner: string) => (isTruthy(key, scope) ? inner : ''));
    }
    return out;
  };

  // 1. Expand {{#each events}} ... {{/each}}
  html = html.replace(/\{\{#each\s+events\s*\}\}([\s\S]*?)\{\{\/each\}\}/g, (_m, body: string) =>
    events
      .map((ev, idx) => {
        const itemScope: ScalarMap = {
          ...scalars,
          name: escapeHtml(ev.name.trim()),
          when: escapeHtml((ev.when ?? '').trim()),
          where: escapeHtml((ev.where ?? '').trim()),
          dressCode: escapeHtml((ev.dressCode ?? '').trim()),
          index: String(idx + 1),
        };
        return resolveTokens(resolveConditionals(body, itemScope), itemScope);
      })
      .join('\n'),
  );

  // 2. Expand {{#each photos}} ... {{/each}}
  html = html.replace(/\{\{#each\s+photos\s*\}\}([\s\S]*?)\{\{\/each\}\}/g, (_m, body: string) =>
    photos
      .map((ph, idx) => {
        const itemScope: ScalarMap = {
          ...scalars,
          small: ph.small,
          full: ph.full,
          index: String(idx + 1),
        };
        return resolveTokens(resolveConditionals(body, itemScope), itemScope);
      })
      .join('\n'),
  );

  // 3. Resolve top-level {{#if key}} ... {{/if}}
  html = resolveConditionals(html, scalars);

  // 4. Resolve remaining {{t.*}} and {{key|Default}} placeholders
  html = resolveTokens(html, scalars);

  // 5. Inject lang / dir / script font / locale contract metadata without overriding template design
  html = html.replace(/<html([^>]*)>/i, (_m, attrs: string) => {
    const cleaned = attrs.replace(/\s(lang|dir)="[^"]*"/gi, '');
    return `<html${cleaned} lang="${escapeHtml(loc)}" dir="${contract.dir}">`;
  });

  const headInjections: string[] = [];
  if (contract.googleFontsUrl) {
    headInjections.push(`<link rel="stylesheet" href="${escapeHtml(contract.googleFontsUrl)}" />`);
  }
  const safeContractJson = JSON.stringify({
    country: contract.country,
    language: contract.language,
    locale: loc,
    dir: contract.dir,
    fontFamily: contract.fontFamily,
    timeZone: tz,
  }).replace(/</g, '\\u003c');
  headInjections.push(`<script type="application/json" id="vikiora-locale-contract">${safeContractJson}</script>`);
  headInjections.push(
    `<style id="vk-responsive">` +
      `@media (min-width:640px){` +
        `.wrap{max-width:620px!important;padding-left:24px!important;padding-right:24px!important}` +
        `.cd{max-width:440px!important;gap:12px!important}` +
        `.photos img{height:320px!important}` +
      `}` +
      `@media (min-width:1024px){` +
        `.wrap{max-width:780px!important;padding-left:32px!important;padding-right:32px!important}` +
        `.cd{max-width:520px!important;gap:14px!important}` +
        `.photos img{height:360px!important}` +
      `}` +
    `</style>`,
  );
  if (contract.dir === 'rtl' || contract.googleFontsUrl) {
    headInjections.push(
      `<style>:root{--vk-locale-font:${contract.fontFamily}}body[data-dir="rtl"]{direction:rtl}body[data-script-font="true"]{font-family:var(--vk-locale-font),inherit}</style>`,
    );
  }
  if (headInjections.length && /<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, `${headInjections.join('\n')}\n</head>`);
  }

  const bodyAttrs = `${preview ? ' data-preview="true"' : ''}${skipGate ? ' data-skip-gate="true"' : ''} data-lang="${escapeHtml(lang)}" data-locale="${escapeHtml(loc)}" data-dir="${contract.dir}"${contract.googleFontsUrl ? ' data-script-font="true"' : ''}`;
  if (/<body[^>]*>/i.test(html)) {
    html = html.replace(/<body([^>]*)>/i, (_m, attrs: string) => `<body${attrs}${bodyAttrs}>`);
  }

  return html;
}
