import { normalizePlanId, planConfig } from './plans';
import type { InviteConfig, PlanId } from './types';

const DAY_MS = 86_400_000;
export const RESCHEDULE_WINDOW_DAYS = 30;
export const RESCHEDULE_ERROR_MSG =
  'Published invitations can be rescheduled within ±30 days of the original event date.';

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

/** Best-effort parse of a date string from an event's free-text `when` field, inheriting year from fallback. */
function parseEventDate(when: string, fallbackYear: number): Date | null {
  if (!when) return null;
  const iso = when.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) {
    const d = new Date(`${iso[1]}-${iso[2]}-${iso[3]}T23:59:59+05:30`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const dmy = when.match(/\b(\d{1,2})\s+([A-Za-z]{3,9})(?:[,\s]+(\d{4}))?\b/);
  if (dmy) {
    const day = Number(dmy[1]);
    const mon = MONTHS[dmy[2].toLowerCase()];
    const year = dmy[3] ? Number(dmy[3]) : fallbackYear;
    if (mon !== undefined && day >= 1 && day <= 31) {
      const d = new Date(Date.UTC(year, mon, day, 18, 29, 59)); // end of day IST
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }
  return null;
}

/**
 * Multi-day aware final event date resolver.
 * Uses the latest date across `config.dateTime` and all `config.events`
 * so a 3-day wedding (Haldi Day 1 -> Reception Day 3) expires relative to Day 3.
 */
export function resolveLastEventDate(config: Pick<InviteConfig, 'dateTime' | 'events'>): Date {
  const base = config.dateTime ? new Date(config.dateTime) : new Date();
  const validBase = Number.isNaN(base.getTime()) ? new Date() : base;
  const fallbackYear = validBase.getUTCFullYear();

  let latest = validBase;
  for (const ev of config.events ?? []) {
    const parsed = parseEventDate(ev.when || '', fallbackYear);
    if (parsed && parsed.getTime() > latest.getTime()) {
      latest = parsed;
    }
  }
  return latest;
}

/**
 * Computes `expiresAt` from `planConfig`:
 * - Free Preview: min(createdAt + 7 days, lastEventDate)
 * - Silver: lastEventDate + 15 days
 * - Gold: lastEventDate + 30 days
 * - Platinum: lastEventDate + 45 days
 */
export function computeExpiresAt(params: {
  planId: PlanId | string;
  createdAt?: Date | string;
  lastEventDate: Date;
}): Date {
  const plan = planConfig[normalizePlanId(params.planId)];
  const created = params.createdAt ? new Date(params.createdAt) : new Date();
  const validCreated = Number.isNaN(created.getTime()) ? new Date() : created;

  if (plan.id === 'free') {
    const plus7 = new Date(validCreated.getTime() + plan.expiryBufferDays * DAY_MS);
    return plus7.getTime() < params.lastEventDate.getTime() ? plus7 : new Date(params.lastEventDate.getTime());
  }
  return new Date(params.lastEventDate.getTime() + plan.expiryBufferDays * DAY_MS);
}

/**
 * Post-publish date-extending abuse protection:
 * Allows rescheduling within ±30 days of `originalPublishedEventDate`, rejects beyond.
 */
export function validateRescheduleWindow(
  originalPublishedEventDate: Date | string | null | undefined,
  newLastEventDate: Date,
): { ok: true } | { ok: false; error: string } {
  if (!originalPublishedEventDate) return { ok: true };
  const orig = new Date(originalPublishedEventDate);
  if (Number.isNaN(orig.getTime())) return { ok: true };
  const diffDays = Math.abs(newLastEventDate.getTime() - orig.getTime()) / DAY_MS;
  if (diffDays > RESCHEDULE_WINDOW_DAYS) {
    return { ok: false, error: RESCHEDULE_ERROR_MSG };
  }
  return { ok: true };
}

export function isInvitationExpired(inv: { status?: string | null; expires_at?: Date | string | null }): boolean {
  if (inv.status === 'EXPIRED') return true;
  if (!inv.expires_at) return false;
  const exp = new Date(inv.expires_at);
  return !Number.isNaN(exp.getTime()) && Date.now() > exp.getTime();
}

export function formatExpiryDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

/** Builds the non-sensitive celebration title retained on the "Celebration Concluded" screen. */
export function buildEventTitle(config: Pick<InviteConfig, 'names' | 'occasion'>): string {
  const names = (config.names ?? []).map((n) => n.trim()).filter(Boolean).join(' & ');
  const suffixMap = {
    wedding: 'Wedding',
    engagement: 'Engagement',
    birthday: 'Birthday',
    anniversary: 'Anniversary',
    housewarming: 'Housewarming',
    celebration: 'Celebration',
  };
  const suffix = suffixMap[config.occasion] ?? 'Celebration';
  if (!names) return `A Vikiora ${suffix}`;
  return `${names}'s ${suffix}`;
}
