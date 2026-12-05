import type { InviteAddons, Occasion, PlanId } from './types';
import type { TemplateTier } from './occasions';

/**
 * Single source of truth for Vikiora's Per-Template Pricing & Optional Add-Ons.
 * - Free preview & full customization before payment.
 * - One-time price shown directly on every template (₹99–₹249).
 * - Reasonable photo uploads (5 photos) included in every template price.
 * - Optional paid add-ons: Extra Photo Capacity, Guest-List Manager, Discounted HTML + Video Bundle.
 */
export const PAYMENTS_DISABLED_MSG = 'Payments are not enabled.';

/** Single switch for live payment routes. Defaults to false until PRICING_ENABLED=true is set. */
export function isPricingEnabled(): boolean {
  return process.env.PRICING_ENABLED === 'true';
}

export const INCLUDED_TEMPLATE_PHOTOS = 2;
export const DEFAULT_VALIDITY_DAYS = 30;

export const ADDON_CATALOG = {
  extraPhotos: {
    id: 'extraPhotos' as const,
    name: 'Extra Swipeable Photo Gallery',
    shortName: '+20 Gallery Photos',
    price: 49,
    priceLabel: '₹49',
    extraPhotos: 20,
    totalPhotos: INCLUDED_TEMPLATE_PHOTOS + 20,
    validityDays: 60,
    badge: 'Photo Add-On',
    description: 'Unlock a swipeable gallery slider below your schedule with up to 20 extra photos (couple, venue, family, kids, or any shots) + 60-day storage.',
  },
  guestList: {
    id: 'guestList' as const,
    name: 'Guest-List & Personal Links',
    shortName: 'Guest-List Manager',
    price: 99,
    priceLabel: '₹99',
    maxGuests: 500,
    badge: 'Optional Add-On',
    description: 'Unlock personalized "Dear Ramesh Mama" links, 1-click personal WhatsApp sender, live open tracking, and CSV export (up to 500 guests).',
  },
  videoBundle: {
    id: 'videoBundle' as const,
    name: 'Wedding HTML + Video Bundle',
    shortName: 'HTML + Video Bundle',
    price: 149,
    regularPrice: 199,
    savings: 50,
    priceLabel: '₹149',
    badge: 'Save ₹50',
    description: 'Pair your interactive HTML invitation with a matching downloadable HD WhatsApp Video Invite (₹149 bundle price instead of ₹199).',
  },
} as const;

export type AddonId = keyof typeof ADDON_CATALOG;

/** Computes the server- and client-consistent one-time total for a selected template + optional add-ons. */
export function calculateInvitationTotal(params: {
  templatePriceInr: number;
  addons?: InviteAddons | null;
}): {
  basePrice: number;
  extraPhotosPrice: number;
  guestListPrice: number;
  videoBundlePrice: number;
  savings: number;
  total: number;
} {
  const basePrice = Math.max(0, Math.round(params.templatePriceInr || 0));
  const addons = params.addons || {};
  const extraPhotosPrice = addons.extraPhotos ? ADDON_CATALOG.extraPhotos.price : 0;
  const guestListPrice = addons.guestList ? ADDON_CATALOG.guestList.price : 0;
  const videoBundlePrice = addons.videoBundle ? ADDON_CATALOG.videoBundle.price : 0;
  const savings = addons.videoBundle ? ADDON_CATALOG.videoBundle.savings : 0;
  return {
    basePrice,
    extraPhotosPrice,
    guestListPrice,
    videoBundlePrice,
    savings,
    total: basePrice + extraPhotosPrice + guestListPrice + videoBundlePrice,
  };
}

/** Returns the photo upload capacity for an invitation (5 included, 25 with Extra Photo Pack). */
export function effectivePhotoLimit(addons?: InviteAddons | null): number {
  return addons?.extraPhotos
    ? ADDON_CATALOG.extraPhotos.totalPhotos
    : INCLUDED_TEMPLATE_PHOTOS;
}

/** Returns whether guest-list management is unlocked for this invitation. */
export function isGuestListUnlocked(planId: PlanId | string, addons?: InviteAddons | null): boolean {
  if (!isPricingEnabled()) return true;
  const norm = normalizePlanId(planId);
  if (norm === 'free') return false;
  if (addons && typeof addons === 'object' && 'guestList' in addons) {
    return Boolean(addons.guestList);
  }
  return norm === 'gold' || norm === 'platinum';
}

/** Maps a per-template purchase + add-ons onto a DB-compatible `PlanId` for existing schema constraints. */
export function resolveStoragePlanId(addons?: InviteAddons | null): PlanId {
  if (addons?.videoBundle) return 'platinum';
  if (addons?.guestList || addons?.extraPhotos) return 'gold';
  return 'silver';
}

export const PRICING_SUMMARY_NOTE =
  'Every template includes free live preview & customization before payment, unlimited general WhatsApp link views, 2 optional photos (e.g. Bride & Groom), Google Maps, countdown, background music, and open RSVP. Add the Swipeable Photo Gallery (+₹49), Guest-List Manager (+₹99), or the discounted HTML + Video Bundle (+₹149) only if you need them.';

// ============================================================================
// Backward-compatible exports for existing DB / expiry / compiler helpers
// ============================================================================

export type Plan = {
  id: PlanId;
  name: string;
  shortName: string;
  price: number;
  priceLabel: string;
  badge: string;
  popular?: boolean;
  maxGuests: number;
  maxPhotos: number;
  maxEvents: number;
  allowVideo: boolean;
  allowMusic: boolean;
  video: boolean;
  music: boolean;
  autoApiQuota: number;
  expiryBufferDays: number;
  expiryLabel: string;
  allowedTemplateTiers: TemplateTier[];
  rsvp: boolean;
  personalLinks: boolean;
  ads: boolean;
  blurb: string;
  highlights: string[];
};

export const planConfig: Record<PlanId, Plan> = {
  free: {
    id: 'free',
    name: 'Free Preview',
    shortName: 'Preview',
    price: 0,
    priceLabel: '₹0',
    badge: 'Free Preview',
    maxGuests: 0,
    maxPhotos: INCLUDED_TEMPLATE_PHOTOS,
    maxEvents: 10,
    allowVideo: true,
    allowMusic: true,
    video: true,
    music: true,
    autoApiQuota: 0,
    expiryBufferDays: 7,
    expiryLabel: '7-day preview',
    allowedTemplateTiers: ['free', 'silver', 'gold', 'platinum'],
    rsvp: false,
    personalLinks: false,
    ads: true,
    blurb: 'Preview and customize any template for free before paying.',
    highlights: [
      'Free live preview & customization on every template',
      'Pay once only when you are ready to publish',
    ],
  },
  silver: {
    id: 'silver',
    name: 'Single Invitation',
    shortName: 'Template',
    price: 149,
    priceLabel: '₹99–₹249',
    badge: 'Per Template',
    maxGuests: 500,
    maxPhotos: INCLUDED_TEMPLATE_PHOTOS,
    maxEvents: 10,
    allowVideo: true,
    allowMusic: true,
    video: true,
    music: true,
    autoApiQuota: 0,
    expiryBufferDays: DEFAULT_VALIDITY_DAYS,
    expiryLabel: 'Event Date + 30 days',
    allowedTemplateTiers: ['free', 'silver', 'gold', 'platinum'],
    rsvp: true,
    personalLinks: true,
    ads: false,
    blurb: 'One-time purchase for your selected invitation template with 5 photos included.',
    highlights: [
      'Ad-free live invite with unlimited general link views',
      '2 photo uploads included',
      'Google Maps, countdown, music & open RSVP',
      'Active until Event Date + 30 days',
    ],
  },
  gold: {
    id: 'gold',
    name: 'Invitation + Add-Ons',
    shortName: 'Plus Add-Ons',
    price: 248,
    priceLabel: 'From ₹248',
    badge: 'Most Popular',
    popular: true,
    maxGuests: ADDON_CATALOG.guestList.maxGuests,
    maxPhotos: ADDON_CATALOG.extraPhotos.totalPhotos,
    maxEvents: 10,
    allowVideo: true,
    allowMusic: true,
    video: true,
    music: true,
    autoApiQuota: 0,
    expiryBufferDays: 60,
    expiryLabel: 'Event Date + 60 days',
    allowedTemplateTiers: ['free', 'silver', 'gold', 'platinum'],
    rsvp: true,
    personalLinks: true,
    ads: false,
    blurb: 'Selected template enhanced with Extra Photos and/or Guest-List Manager.',
    highlights: [
      'Up to 22 photos with Extra Photo Pack (+₹49)',
      'Personalized guest links & open tracking (+₹99)',
      'Active until Event Date + 60 days',
    ],
  },
  platinum: {
    id: 'platinum',
    name: 'HTML + Video Bundle',
    shortName: 'Bundle',
    price: 348,
    priceLabel: 'Save ₹50',
    badge: 'Best Value Bundle',
    maxGuests: ADDON_CATALOG.guestList.maxGuests,
    maxPhotos: ADDON_CATALOG.extraPhotos.totalPhotos,
    maxEvents: 10,
    allowVideo: true,
    allowMusic: true,
    video: true,
    music: true,
    autoApiQuota: 0,
    expiryBufferDays: 60,
    expiryLabel: 'Event Date + 60 days',
    allowedTemplateTiers: ['free', 'silver', 'gold', 'platinum'],
    rsvp: true,
    personalLinks: true,
    ads: false,
    blurb: 'Discounted wedding HTML + matching HD WhatsApp Video Invite bundle.',
    highlights: [
      'Selected interactive HTML invitation',
      'Matching HD WhatsApp Video Invite (+₹149, Save ₹50)',
      'Active until Event Date + 60 days',
    ],
  },
};

/** @deprecated Bulk WhatsApp API add-on removed; kept as stub only if referenced. */
export const WHATSAPP_API_ADDON = {
  id: 'guest-list-addon',
  name: ADDON_CATALOG.guestList.name,
  price: ADDON_CATALOG.guestList.price,
  priceLabel: ADDON_CATALOG.guestList.priceLabel,
  blasts: 0,
  badge: ADDON_CATALOG.guestList.badge,
  eligiblePlans: ['silver', 'gold', 'platinum'] as PlanId[],
  description: ADDON_CATALOG.guestList.description,
};

export const PLANS: Record<PlanId, Plan> = planConfig;
export const PLAN_ORDER: PlanId[] = ['free', 'silver', 'gold', 'platinum'];

export function normalizePlanId(raw: unknown): PlanId {
  if (raw === 'free' || raw === 'silver' || raw === 'gold' || raw === 'platinum') return raw;
  if (raw === 'basic') return 'silver';
  if (raw === 'personal') return 'gold';
  if (raw === 'family') return 'platinum';
  return 'free';
}

export function isPlanId(x: unknown): x is PlanId {
  return typeof x === 'string' && x in planConfig;
}

export function effectivePlanId(stored: PlanId | string): PlanId {
  const norm = normalizePlanId(stored);
  return isPricingEnabled() ? norm : 'platinum';
}

export function effectivePlan(stored: PlanId | string): Plan {
  return planConfig[effectivePlanId(stored)];
}

export function planPrice(plan: PlanId, _occasion?: Occasion): number {
  return planConfig[plan].price;
}

export function upgradePrice(from: PlanId, to: PlanId, occasion?: Occasion): number {
  return Math.max(0, planPrice(to, occasion) - planPrice(from, occasion));
}

/** Every template is freely previewable and customizable before payment. */
export function canUseTemplateTier(_planId: PlanId, _tier: TemplateTier): boolean {
  return true;
}

export function requiredPlanForTier(_tier: TemplateTier): PlanId {
  return 'silver';
}

export function nextPhotoUpgradePlan(_planId: PlanId): PlanId | null {
  return 'gold';
}

export type GuestCapState = {
  planId: PlanId;
  planName: string;
  maxGuests: number;
  autoApiQuota: number;
  expiryLabel: string;
};

export function getGuestCapState(planId: PlanId): GuestCapState {
  const p = planConfig[planId];
  return {
    planId: p.id,
    planName: p.name,
    maxGuests: p.maxGuests,
    autoApiQuota: 0,
    expiryLabel: p.expiryLabel,
  };
}

export const SENDING_ADDON_NOTE = PRICING_SUMMARY_NOTE;
