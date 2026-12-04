import { q } from './db';
import { buildEventTitle } from './expiry';
import { normalizePhone } from './util';
import type { EventItem, InviteConfig } from './types';

export type FunctionStatus = 'past' | 'today' | 'upcoming';

export type ResolvedFunction = {
  name: string;
  when: string;
  where: string;
  dressCode?: string;
  /** Resolved ISO timestamp used for chronological FIFO sorting */
  atIso: string;
  /** Calendar date key in Asia/Kolkata (YYYY-MM-DD) */
  dayKey: string;
  status: FunctionStatus;
};

export type ReceivedInvitationItem = {
  invitationId: string;
  slug: string;
  title: string;
  occasion: string;
  ownerName: string | null;
  guestName: string;
  inviteCode: string | null;
  replyStatus: string | null;
  headcount: number | null;
  venueName: string;
  venueAddress: string;
  mapQuery: string;
  role: 'invitee' | 'organizer';
  manageKey?: string;
  /** Next upcoming (or today's) function for this invitation */
  nextFunction: ResolvedFunction;
  /** All functions happening today for this invitation */
  todayFunctions: ResolvedFunction[];
  /** All functions in chronological order */
  functions: ResolvedFunction[];
  /** True when at least one function is happening today */
  isToday: boolean;
  /** Whole days until nextFunction (0 = today, 1 = tomorrow, ...) */
  daysUntilNext: number;
  /** End-of-last-function ISO timestamp */
  lastFunctionIso: string;
};

const IST_TZ = 'Asia/Kolkata';

const MONTHS: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

/** Formats a Date as YYYY-MM-DD in IST so "Today" checks are accurate across Indian events. */
export function toIstDayKey(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

/** Whole calendar day difference between two YYYY-MM-DD keys (b - a). */
export function dayKeyDiff(a: string, b: string): number {
  const da = Date.parse(`${a}T00:00:00Z`);
  const db = Date.parse(`${b}T00:00:00Z`);
  if (Number.isNaN(da) || Number.isNaN(db)) return 0;
  return Math.round((db - da) / 86_400_000);
}

/** Parses optional time like "10:00 AM", "7:30 PM", "18:30" into 24-hour { hour, minute }. */
function parseTimeOfDay(text: string): { hour: number; minute: number } {
  const ampm = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (ampm) {
    let hour = Number(ampm[1]);
    const minute = ampm[2] ? Number(ampm[2]) : 0;
    const meridiem = ampm[3].toLowerCase();
    if (meridiem === 'pm' && hour < 12) hour += 12;
    if (meridiem === 'am' && hour === 12) hour = 0;
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      return { hour, minute };
    }
  }
  const h24 = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (h24) {
    return { hour: Number(h24[1]), minute: Number(h24[2]) };
  }
  return { hour: 12, minute: 0 };
}

function makeIstDate(year: number, monthIndex: number, day: number, hour: number, minute: number): Date | null {
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const hh = String(hour).padStart(2, '0');
  const mi = String(minute).padStart(2, '0');
  const d = new Date(`${year}-${mm}-${dd}T${hh}:${mi}:00+05:30`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Best-effort timestamp parser for a single function item (supports ISO `dateTime` or free-text `when`). */
export function parseFunctionTimestamp(ev: EventItem, fallbackDate: Date): Date | null {
  if (ev.dateTime) {
    const direct = new Date(ev.dateTime);
    if (!Number.isNaN(direct.getTime())) return direct;
  }

  const when = (ev.when || '').trim();
  if (!when) return null;

  const { hour, minute } = parseTimeOfDay(when);
  const fallbackYear = Number(toIstDayKey(fallbackDate).slice(0, 4)) || fallbackDate.getUTCFullYear();

  // YYYY-MM-DD
  const iso = when.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) {
    return makeIstDate(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), hour, minute);
  }

  // "10 Feb", "10 February 2027"
  const dmy = when.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})(?:[,\s]+(\d{4}))?\b/);
  if (dmy) {
    const day = Number(dmy[1]);
    const mon = MONTHS[dmy[2].toLowerCase()];
    const year = dmy[3] ? Number(dmy[3]) : fallbackYear;
    if (mon !== undefined && day >= 1 && day <= 31) {
      return makeIstDate(year, mon, day, hour, minute);
    }
  }

  // "Feb 10", "February 10, 2027"
  const mdy = when.match(/\b([A-Za-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?(?:[,\s]+(\d{4}))?\b/);
  if (mdy) {
    const mon = MONTHS[mdy[1].toLowerCase()];
    const day = Number(mdy[2]);
    const year = mdy[3] ? Number(mdy[3]) : fallbackYear;
    if (mon !== undefined && day >= 1 && day <= 31) {
      return makeIstDate(year, mon, day, hour, minute);
    }
  }

  return null;
}

export type ResolvedSchedule = {
  /** Null if every function (including the final program) has ended -> auto-cleared from active log */
  isConcluded: boolean;
  functions: ResolvedFunction[];
  nextFunction: ResolvedFunction | null;
  todayFunctions: ResolvedFunction[];
  isToday: boolean;
  daysUntilNext: number;
  lastFunctionIso: string;
};

/**
 * Pure multi-function schedule resolver:
 * - Resolves every sub-function (Haldi, Mehendi, Wedding, Reception) in chronological order.
 * - Flags functions happening today in IST.
 * - Auto-clears (`isConcluded: true`) once the last function's calendar day has passed.
 * - Picks `nextFunction` as the earliest function happening today or upcoming (FIFO).
 */
export function resolveFunctionSchedule(
  config: Pick<InviteConfig, 'dateTime' | 'events' | 'venue' | 'occasion'>,
  fallbackEventOn: string | Date | null,
  fallbackLastEventOn: string | Date | null,
  now: Date = new Date(),
): ResolvedSchedule {
  const todayKey = toIstDayKey(now);

  const baseCandidate = config?.dateTime
    ? new Date(config.dateTime)
    : fallbackEventOn
      ? new Date(fallbackEventOn)
      : fallbackLastEventOn
        ? new Date(fallbackLastEventOn)
        : null;
  const fallbackDate = baseCandidate && !Number.isNaN(baseCandidate.getTime()) ? baseCandidate : now;

  const rawEvents = Array.isArray(config?.events) ? config.events : [];
  const parsed: ResolvedFunction[] = [];

  for (const ev of rawEvents) {
    if (!ev?.name) continue;
    const ts = parseFunctionTimestamp(ev, fallbackDate) ?? fallbackDate;
    const dayKey = toIstDayKey(ts);
    const status: FunctionStatus =
      dayKey === todayKey ? 'today' : dayKey > todayKey ? 'upcoming' : 'past';
    parsed.push({
      name: ev.name,
      when: ev.when || formatShortIst(ts),
      where: ev.where || config?.venue?.name || '',
      dressCode: ev.dressCode,
      atIso: ts.toISOString(),
      dayKey,
      status,
    });
  }

  if (parsed.length === 0) {
    const ts = fallbackDate;
    const dayKey = toIstDayKey(ts);
    const status: FunctionStatus =
      dayKey === todayKey ? 'today' : dayKey > todayKey ? 'upcoming' : 'past';
    parsed.push({
      name: defaultFunctionLabel(config?.occasion),
      when: formatShortIst(ts),
      where: config?.venue?.name || '',
      atIso: ts.toISOString(),
      dayKey,
      status,
    });
  }

  // Sort all functions chronologically (FIFO / soonest first)
  parsed.sort((a, b) => Date.parse(a.atIso) - Date.parse(b.atIso));

  // Last function date (also consider DB's last_event_on if later)
  let lastIso = parsed[parsed.length - 1].atIso;
  let lastDayKey = parsed[parsed.length - 1].dayKey;
  if (fallbackLastEventOn) {
    const dbLast = new Date(fallbackLastEventOn);
    if (!Number.isNaN(dbLast.getTime()) && dbLast.getTime() > Date.parse(lastIso)) {
      lastIso = dbLast.toISOString();
      lastDayKey = toIstDayKey(dbLast);
    }
  }

  // Auto-clear rule: once the last program's day has ended (lastDayKey < todayKey), clear from active log.
  const isConcluded = lastDayKey < todayKey;
  const todayFunctions = parsed.filter((f) => f.status === 'today');
  const activeFunctions = parsed.filter((f) => f.status === 'today' || f.status === 'upcoming');
  const nextFunction = activeFunctions[0] ?? null;
  const isToday = todayFunctions.length > 0;
  const daysUntilNext = nextFunction ? Math.max(0, dayKeyDiff(todayKey, nextFunction.dayKey)) : -1;

  return {
    isConcluded,
    functions: parsed,
    nextFunction,
    todayFunctions,
    isToday,
    daysUntilNext,
    lastFunctionIso: lastIso,
  };
}

function defaultFunctionLabel(occasion?: string): string {
  switch (occasion) {
    case 'wedding': return 'Wedding Ceremony';
    case 'engagement': return 'Engagement Ceremony';
    case 'birthday': return 'Birthday Celebration';
    case 'anniversary': return 'Anniversary Celebration';
    case 'housewarming': return 'Griha Pravesh';
    default: return 'Celebration';
  }
}

function formatShortIst(date: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TZ,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

/**
 * Sorts active invitations strictly by soonest upcoming function (FIFO):
 * 1. Happening Today first (ordered by earliest function time today).
 * 2. Upcoming next (ordered by earliest upcoming function timestamp).
 */
export function sortActiveInvitations(items: ReceivedInvitationItem[]): ReceivedInvitationItem[] {
  return [...items].sort((a, b) => {
    if (a.isToday !== b.isToday) return a.isToday ? -1 : 1;
    return Date.parse(a.nextFunction.atIso) - Date.parse(b.nextFunction.atIso);
  });
}

type ReceivedDbRow = {
  invitation_id: string;
  slug: string;
  event_title: string | null;
  occasion: string;
  owner_name: string | null;
  event_on: string | null;
  last_event_on: string | null;
  config_json: InviteConfig;
  guest_name: string;
  invite_code: string | null;
  reply_status: string | null;
  headcount: number | null;
};

/**
 * Fetches all active invitations received by a user's mobile number,
 * auto-clears any invitation whose final program has ended,
 * and sorts them in strict upcoming-function FIFO order (Today first).
 */
export async function getReceivedInvitationsForMobile(
  mobile: string | null | undefined,
  now: Date = new Date(),
): Promise<ReceivedInvitationItem[]> {
  const norm = normalizePhone(mobile);
  if (!norm) return [];

  // Also match 10-digit suffix in case an older guest record omitted country code
  const last10 = norm.length > 10 ? norm.slice(-10) : norm;

  const rows = await q<ReceivedDbRow>(
    `SELECT DISTINCT ON (i.id)
       i.id AS invitation_id,
       i.slug,
       i.event_title,
       i.occasion,
       i.owner_name,
       i.event_on,
       i.last_event_on,
       i.config_json,
       g.guest_name,
       g.invite_code,
       g.reply_status,
       g.headcount
     FROM r_invitation_guest g
     JOIN m_invitation i ON i.id = g.invitation_id
    WHERE i.is_expired = 0
      AND g.whatsapp_number IS NOT NULL
      AND (
        REGEXP_REPLACE(g.whatsapp_number, '[^0-9]', '', 'g') = $1
        OR RIGHT(REGEXP_REPLACE(g.whatsapp_number, '[^0-9]', '', 'g'), 10) = $2
      )
    ORDER BY i.id, g.created_on DESC
    LIMIT 100`,
    [norm, last10],
  );

  const active: ReceivedInvitationItem[] = [];
  for (const r of rows) {
    const cfg = r.config_json;
    const schedule = resolveFunctionSchedule(cfg, r.event_on, r.last_event_on, now);
    if (schedule.isConcluded || !schedule.nextFunction) continue;

    active.push({
      invitationId: String(r.invitation_id),
      slug: r.slug,
      title: r.event_title || (cfg ? buildEventTitle(cfg) : r.slug),
      occasion: r.occasion,
      ownerName: r.owner_name,
      guestName: r.guest_name,
      inviteCode: r.invite_code,
      replyStatus: r.reply_status,
      headcount: r.headcount,
      venueName: cfg?.venue?.name || '',
      venueAddress: cfg?.venue?.address || '',
      mapQuery: cfg?.venue?.mapQuery || cfg?.venue?.name || '',
      role: 'invitee',
      nextFunction: schedule.nextFunction,
      todayFunctions: schedule.todayFunctions,
      functions: schedule.functions,
      isToday: schedule.isToday,
      daysUntilNext: schedule.daysUntilNext,
      lastFunctionIso: schedule.lastFunctionIso,
    });
  }

  return sortActiveInvitations(active);
}

type HostedUpcomingRow = {
  id: string;
  slug: string;
  manage_key: string;
  event_title: string | null;
  occasion: string;
  owner_name: string | null;
  event_on: string | null;
  last_event_on: string | null;
  config_json: InviteConfig;
};

/**
 * Returns active upcoming/today invitations for the Homepage Banner:
 * combines received invitations (by mobile) + user's own hosted invitations,
 * auto-clearing concluded programs and sorting Today's functions first.
 */
export async function getUpcomingForHomepage(
  user: { id: string; mobile: string | null },
  now: Date = new Date(),
): Promise<ReceivedInvitationItem[]> {
  const [received, hostedRows] = await Promise.all([
    getReceivedInvitationsForMobile(user.mobile, now),
    q<HostedUpcomingRow>(
      `SELECT id, slug, manage_key, event_title, occasion, owner_name, event_on, last_event_on, config_json
         FROM m_invitation
        WHERE user_id = $1 AND is_expired = 0
        ORDER BY event_on ASC NULLS LAST
        LIMIT 30`,
      [user.id],
    ),
  ]);

  const seenIds = new Set(received.map((r) => r.invitationId));
  const combined: ReceivedInvitationItem[] = [...received];

  for (const h of hostedRows) {
    const invId = String(h.id);
    if (seenIds.has(invId)) continue;
    const cfg = h.config_json;
    const schedule = resolveFunctionSchedule(cfg, h.event_on, h.last_event_on, now);
    if (schedule.isConcluded || !schedule.nextFunction) continue;

    combined.push({
      invitationId: invId,
      slug: h.slug,
      manageKey: h.manage_key,
      title: h.event_title || (cfg ? buildEventTitle(cfg) : h.slug),
      occasion: h.occasion,
      ownerName: h.owner_name,
      guestName: 'Host',
      inviteCode: null,
      replyStatus: null,
      headcount: null,
      venueName: cfg?.venue?.name || '',
      venueAddress: cfg?.venue?.address || '',
      mapQuery: cfg?.venue?.mapQuery || cfg?.venue?.name || '',
      role: 'organizer',
      nextFunction: schedule.nextFunction,
      todayFunctions: schedule.todayFunctions,
      functions: schedule.functions,
      isToday: schedule.isToday,
      daysUntilNext: schedule.daysUntilNext,
      lastFunctionIso: schedule.lastFunctionIso,
    });
  }

  return sortActiveInvitations(combined);
}
