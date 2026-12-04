import type { InviteConfig, Occasion } from './types';
import { getTemplate, isCoupleOccasion, isOccasion } from './templates';
import { keyFromUrl } from './storage';
import { TRACKS } from './music';
import { buildLocaleCode, isValidCountryCode, normalizeCountryCode, normalizeLanguageCode } from './locale-registry';

const clean = (v: unknown, max: number): string =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';

/** Accepts "2027-02-12T20:30" (no offset) and adds India time. Returns null if the date is invalid. */
export function normalizeDateTime(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  let s = v.trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) s += ':00+05:30';
  else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(s)) s += '+05:30';
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : s;
}

export function sanitizeConfig(raw: any): { config?: InviteConfig; error?: string } {
  if (!raw || typeof raw !== 'object') return { error: 'Missing invitation details.' };
  if (!isOccasion(raw.occasion)) return { error: 'Unknown occasion.' };
  const occasion: Occasion = raw.occasion;
  const tpl = getTemplate(String(raw.template));
  if (!tpl || tpl.occasion !== occasion) return { error: 'Unknown template.' };

  const names = (Array.isArray(raw.names) ? raw.names : []).map((n: unknown) => clean(n, 60)).filter(Boolean);
  const need = isCoupleOccasion(occasion) ? 2 : 1;
  if (names.length < need) return { error: need === 1 ? 'Enter the name.' : 'Enter both names.' };

  const dateTime = normalizeDateTime(raw.dateTime);
  if (!dateTime) return { error: 'Enter a valid date and time.' };

  const venueName = clean(raw.venue?.name, 160);
  if (!venueName) return { error: 'Enter the venue name.' };

  const events = (Array.isArray(raw.events) ? raw.events : [])
    .slice(0, 10)
    .map((e: any) => ({
      name: clean(e?.name, 80),
      when: clean(e?.when, 80),
      ...(e?.dateTime && normalizeDateTime(e.dateTime) ? { dateTime: normalizeDateTime(e.dateTime)! } : {}),
      where: clean(e?.where, 160),
      dressCode: clean(e?.dressCode, 100),
    }))
    .filter((e: any) => e.name);
  if (!events.length) return { error: 'Add at least one event.' };

  const photos = (Array.isArray(raw.photos) ? raw.photos : [])
    .filter((u: unknown): u is string => typeof u === 'string' && keyFromUrl(u) !== null)
    .slice(0, 30);
  const video = typeof raw.video === 'string' && keyFromUrl(raw.video) ? raw.video : null;
  const music = typeof raw.music === 'string' && TRACKS.some((t) => t.id === raw.music) ? raw.music : null;
  const age = Number(raw.age);

  const language = normalizeLanguageCode(raw.language);
  const country = isValidCountryCode(raw.country) ? normalizeCountryCode(raw.country) : undefined;
  const locale = country ? buildLocaleCode(language, country) : undefined;

  const rawAddons = raw.addons && typeof raw.addons === 'object' ? raw.addons : null;
  const addons = rawAddons
    ? {
        extraPhotos: Boolean(rawAddons.extraPhotos),
        guestList: Boolean(rawAddons.guestList),
        videoBundle: Boolean(rawAddons.videoBundle),
        ...(typeof rawAddons.videoTemplateId === 'string' && rawAddons.videoTemplateId.trim()
          ? { videoTemplateId: clean(rawAddons.videoTemplateId, 80) }
          : {}),
      }
    : undefined;

  const config: InviteConfig = {
    occasion, template: tpl.id,
    language,
    ...(country ? { country } : {}),
    ...(locale ? { locale } : {}),
    names: names.slice(0, 2),
    parents: occasion === 'wedding' ? [clean(raw.parents?.[0], 120), clean(raw.parents?.[1], 120)] : undefined,
    age: occasion === 'birthday' && age >= 1 && age <= 120 ? Math.floor(age) : undefined,
    hostLine: clean(raw.hostLine, 200) || undefined,
    dateTime,
    venue: { name: venueName, address: clean(raw.venue?.address, 300), mapQuery: clean(raw.venue?.mapQuery, 300) || undefined },
    events, photos, video, music,
    closingLine: clean(raw.closingLine, 160) || undefined,
    hashtag: clean(raw.hashtag, 40) || undefined,
    ...(addons ? { addons } : {}),
  };
  return { config };
}
