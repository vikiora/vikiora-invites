import type { Occasion, PlanId } from './types';
import type { TemplateTier } from './occasions';

/**
 * Single source of truth for Vikiora's One-Time "Event Pass" pricing & feature limits.
 * Never hard-code prices or limits outside this file.
 */
export const PAYMENTS_DISABLED_MSG = 'Payments are not enabled.';

/** Single switch for live payment routes. Defaults to false until PRICING_ENABLED=true is set. */
export function isPricingEnabled(): boolean {
  return process.env.PRICING_ENABLED === 'true';
}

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
  /** Legacy aliases kept for existing route compatibility */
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
    shortName: 'Free',
    price: 0,
    priceLabel: '₹0',
    badge: 'Forever Free',
    maxGuests: 5,
    maxPhotos: 0,
    maxEvents: 10,
    allowVideo: false,
    allowMusic: false,
    video: false,
    music: false,
    autoApiQuota: 0,
    expiryBufferDays: 7,
    expiryLabel: '7-day expiry from creation',
    allowedTemplateTiers: ['free'],
    rsvp: false,
    personalLinks: true,
    ads: true,
    blurb: 'Try the editor, preview live templates, and test up to 5 personal wa.me links.',
    highlights: [
      'Up to 5 test guest links',
      'Full text editing & live sandboxed preview',
      'Access to Free tier templates',
      '7-day expiry from creation',
      'Personal wa.me 1-click links only (photo & video uploads disabled)',
    ],
  },
  silver: {
    id: 'silver',
    name: 'Silver Pass',
    shortName: 'Silver',
    price: 299,
    priceLabel: '₹299',
    badge: 'Intimate Events',
    maxGuests: 100,
    maxPhotos: 5,
    maxEvents: 10,
    allowVideo: false,
    allowMusic: false,
    video: false,
    music: false,
    autoApiQuota: 0,
    expiryBufferDays: 15,
    expiryLabel: 'Event Date + 15 days',
    allowedTemplateTiers: ['free', 'silver'],
    rsvp: true,
    personalLinks: true,
    ads: false,
    blurb: 'One-time pass for intimate celebrations with custom photos, RSVP dashboard & personal WhatsApp links.',
    highlights: [
      'Up to 100 personalized guest links',
      'Up to 5 custom S3 photo uploads',
      'Free & Silver templates, Google Maps pin, countdown & RSVP dashboard',
      '1-Click Personal WhatsApp Sender (from your own number)',
      'Active until Event Date + 15 days',
    ],
  },
  gold: {
    id: 'gold',
    name: 'Gold Pass',
    shortName: 'Gold',
    price: 699,
    priceLabel: '₹699',
    badge: 'Most Popular · Weddings & Milestones',
    popular: true,
    maxGuests: 300,
    maxPhotos: 15,
    maxEvents: 10,
    allowVideo: false,
    allowMusic: true,
    video: false,
    music: true,
    autoApiQuota: 100,
    expiryBufferDays: 30,
    expiryLabel: 'Event Date + 30 days',
    allowedTemplateTiers: ['free', 'silver', 'gold'],
    rsvp: true,
    personalLinks: true,
    ads: false,
    blurb: 'Our most popular wedding & milestone pass with 100 automated WhatsApp API blasts and live edits.',
    highlights: [
      'Up to 300 personalized guest links',
      'Up to 15 custom S3 photo uploads',
      'Free, Silver & Gold templates, background music, regional scripts & live edits',
      '1-Click Personal WhatsApp Sender OR 100 Automated Vikiora API Blasts',
      'Active until Event Date + 30 days',
    ],
  },
  platinum: {
    id: 'platinum',
    name: 'Platinum Pass',
    shortName: 'Platinum',
    price: 1499,
    priceLabel: '₹1,499',
    badge: 'Grand Celebrations',
    maxGuests: 750,
    maxPhotos: 30,
    maxEvents: 10,
    allowVideo: true,
    allowMusic: true,
    video: true,
    music: true,
    autoApiQuota: 500,
    expiryBufferDays: 45,
    expiryLabel: 'Event Date + 45 days',
    allowedTemplateTiers: ['free', 'silver', 'gold', 'platinum'],
    rsvp: true,
    personalLinks: true,
    ads: false,
    blurb: 'Everything unlocked for grand weddings: custom MP4 video upload, 30 photos & 500 API blasts.',
    highlights: [
      'Up to 750 personalized guest links',
      'Custom MP4 video upload + up to 30 custom S3 photo uploads',
      'Access to all templates (including Platinum video-hero designs)',
      '1-Click Personal WhatsApp Sender OR 500 Automated Vikiora API Blasts',
      'Active until Event Date + 45 days',
    ],
  },
};

export const WHATSAPP_API_ADDON = {
  id: 'whatsapp-api-pack',
  name: 'Extra WhatsApp API Pack',
  price: 249,
  priceLabel: '₹249',
  blasts: 200,
  badge: 'One-Time Top-Up',
  eligiblePlans: ['gold', 'platinum'] as PlanId[],
  description: 'Adds +200 Automated Vikiora WhatsApp API Blasts for Gold and Platinum pass holders who want automated bulk delivery beyond their included quota.',
};

/** Alias kept for compatibility across existing routes. */
export const PLANS: Record<PlanId, Plan> = planConfig;
export const PLAN_ORDER: PlanId[] = ['free', 'silver', 'gold', 'platinum'];

/** Maps legacy plan IDs (basic/personal/family) safely to the new Event Pass tiers. */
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

/** When live pricing is off, server-side routes grant full Platinum limits. */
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

export function canUseTemplateTier(planId: PlanId, tier: TemplateTier): boolean {
  return planConfig[planId].allowedTemplateTiers.includes(tier);
}

export function requiredPlanForTier(tier: TemplateTier): PlanId {
  if (tier === 'platinum') return 'platinum';
  if (tier === 'gold') return 'gold';
  if (tier === 'silver') return 'silver';
  return 'free';
}

export function nextPhotoUpgradePlan(planId: PlanId): PlanId | null {
  if (planId === 'free') return 'silver';
  if (planId === 'silver') return 'gold';
  if (planId === 'gold') return 'platinum';
  return null;
}

export type GuestCapState = {
  planId: PlanId;
  planName: string;
  maxGuests: number;
  autoApiQuota: number;
  expiryLabel: string;
};

/** Shared cap helper consumed by the editor and guest manager module. */
export function getGuestCapState(planId: PlanId): GuestCapState {
  const p = planConfig[planId];
  return {
    planId: p.id,
    planName: p.name,
    maxGuests: p.maxGuests,
    autoApiQuota: p.autoApiQuota,
    expiryLabel: p.expiryLabel,
  };
}

export const SENDING_ADDON_NOTE =
  '1-Click Personal WhatsApp links are included on every pass. Gold (100) and Platinum (500) also include Automated Vikiora WhatsApp API Blasts, with ₹249 (+200 blasts) one-time top-ups available anytime.';
