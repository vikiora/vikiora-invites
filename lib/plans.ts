import type { Occasion, PlanId } from './types';

/**
 * All plan rules and prices live here. Never hard-code a price outside this file.
 * Prices are in rupees. Set PRICING_ENABLED=true in .env to turn on paid plans.
 */
export const PAYMENTS_DISABLED_MSG = 'Payments are not enabled.';

/** Single switch for paid plans. Defaults to false until PRICING_ENABLED=true is set. */
export function isPricingEnabled(): boolean {
  return process.env.PRICING_ENABLED === 'true';
}

export type Plan = {
  id: PlanId;
  name: string;
  price: number;
  maxGuests: number; // guests that can be added to the guest list
  maxPhotos: number;
  maxEvents: number; // event cards shown on the invitation
  rsvp: boolean;
  personalLinks: boolean; // greeting with the guest's name and open tracking
  video: boolean;
  music: boolean;
  ads: boolean; // ads and watermark on the invitation
  blurb: string;
};

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: 'free', name: 'Free', price: 0, maxGuests: 0, maxPhotos: 3, maxEvents: 1,
    rsvp: false, personalLinks: false, video: false, music: false, ads: true,
    blurb: 'One shared link. Our watermark and an ad are shown.',
  },
  basic: {
    id: 'basic', name: 'Basic', price: 99, maxGuests: 50, maxPhotos: 8, maxEvents: 1,
    rsvp: true, personalLinks: false, video: false, music: false, ads: false,
    blurb: 'No ads or watermark. RSVP, countdown, map and calendar button.',
  },
  personal: {
    id: 'personal', name: 'Personal', price: 249, maxGuests: 100, maxPhotos: 12, maxEvents: 1,
    rsvp: true, personalLinks: true, video: false, music: false, ads: false,
    blurb: 'Everything in Basic, plus a personal link for each guest and the "who opened it" list.',
  },
  family: {
    id: 'family', name: 'Family', price: 449, maxGuests: 300, maxPhotos: 25, maxEvents: 10,
    rsvp: true, personalLinks: true, video: true, music: true, ads: false,
    blurb: 'Everything in Personal, plus many events, music and one uploaded video.',
  },
};

export const PLAN_ORDER: PlanId[] = ['free', 'basic', 'personal', 'family'];

/** When pricing is off, every invitation gets the full Family feature set. */
export function effectivePlanId(stored: PlanId): PlanId {
  return isPricingEnabled() ? stored : 'family';
}

export function effectivePlan(stored: PlanId): Plan {
  return PLANS[effectivePlanId(stored)];
}

/** Birthdays get a lower Basic price. */
export function planPrice(plan: PlanId, occasion: Occasion): number {
  if (plan === 'basic' && occasion === 'birthday') return 49;
  return PLANS[plan].price;
}

export function isPlanId(x: unknown): x is PlanId {
  return typeof x === 'string' && x in PLANS;
}

/** Amount to pay when moving from one plan to another. Never negative. */
export function upgradePrice(from: PlanId, to: PlanId, occasion: Occasion): number {
  return Math.max(0, planPrice(to, occasion) - planPrice(from, occasion));
}

export const SENDING_ADDON_NOTE = 'Today you send from your own WhatsApp with one tap per guest, which costs nothing. Platform-managed sending with reminders arrives in a future phase.';
