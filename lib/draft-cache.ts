import type { InviteAddons, InviteConfig, Occasion } from './types';

export type CachedInviteDraft = {
  names?: string[];
  parents?: string[];
  age?: number;
  hostLine?: string;
  dateTime?: string;
  venue?: { name: string; address: string; mapQuery?: string };
  events?: InviteConfig['events'];
  closingLine?: string;
  hashtag?: string;
  music?: string | null;
  addons?: InviteAddons;
  ownerName?: string;
  ownerPhone?: string;
};

const KEY_PREFIX = 'vikiora_session_draft_v1:';

/** Saves the user's filled invitation details in sessionStorage (tab cache, not permanent localStorage). */
export function saveInviteDraft(occasion: Occasion, draft: CachedInviteDraft): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(`${KEY_PREFIX}${occasion}`, JSON.stringify(draft));
  } catch {
    /* ignore storage quota or privacy-mode errors */
  }
}

/** Loads cached invitation details for the given occasion from sessionStorage. */
export function loadInviteDraft(occasion: Occasion): CachedInviteDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(`${KEY_PREFIX}${occasion}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as CachedInviteDraft) : null;
  } catch {
    return null;
  }
}

/** Merges non-empty cached draft fields onto a base template config (preserving the target template ID & language). */
export function mergeDraftIntoConfig(base: InviteConfig, draft: CachedInviteDraft | null): InviteConfig {
  if (!draft) return base;
  const hasNames = Array.isArray(draft.names) && draft.names.some((n) => typeof n === 'string' && n.trim().length > 0);
  const hasVenue = Boolean(draft.venue?.name && draft.venue.name.trim());
  const hasEvents = Array.isArray(draft.events) && draft.events.some((e) => e?.name && e.name.trim());

  return {
    ...base,
    ...(hasNames ? { names: draft.names! } : {}),
    ...(Array.isArray(draft.parents) && draft.parents.some((p) => p?.trim()) ? { parents: draft.parents } : {}),
    ...(typeof draft.age === 'number' && draft.age > 0 ? { age: draft.age } : {}),
    ...(draft.hostLine && draft.hostLine.trim() ? { hostLine: draft.hostLine } : {}),
    ...(draft.dateTime && draft.dateTime.trim() ? { dateTime: draft.dateTime } : {}),
    ...(hasVenue
      ? {
          venue: {
            name: draft.venue!.name,
            address: draft.venue!.address || base.venue.address,
            mapQuery: draft.venue!.mapQuery || draft.venue!.name,
          },
        }
      : {}),
    ...(hasEvents ? { events: draft.events! } : {}),
    ...(draft.closingLine && draft.closingLine.trim() ? { closingLine: draft.closingLine } : {}),
    ...(draft.hashtag && draft.hashtag.trim() ? { hashtag: draft.hashtag } : {}),
    ...(draft.music !== undefined ? { music: draft.music } : {}),
    ...(draft.addons && typeof draft.addons === 'object' ? { addons: { ...(base.addons ?? {}), ...draft.addons } } : {}),
  };
}
