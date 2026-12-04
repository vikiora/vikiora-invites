import type { Occasion } from './types';

export type TemplateTier = 'free' | 'silver' | 'gold' | 'platinum';

export type TemplateMeta = {
  id: string;
  name: string;
  occasion: Occasion;
  tier: TemplateTier;
  /** Direct one-time discounted price in INR shown on every template card (0 = Free) */
  priceInr: number;
  /** Original (anchor) price in INR before discount (0 = Free) */
  originalPriceInr: number;
  /** Percentage discount badge (e.g. 60 for "60% OFF") */
  discountPct: number;
  /** Photo uploads included in the base template price */
  includedPhotos: number;
  description: string;
  colors: string[];
};

export type OccasionMeta = {
  id: Occasion;
  label: string;
  shortLabel: string;
  hindiLabel: string;
  tagline: string;
  icon: string;
  bg: string;
};

/** Single source of truth for all supported occasion categories (client-safe). */
export const OCCASIONS: OccasionMeta[] = [
  {
    id: 'wedding',
    label: 'Weddings',
    shortLabel: 'Wedding',
    hindiLabel: 'विवाह',
    tagline: 'Haldi, Mehendi, Sangeet, Pheras & Reception suites',
    icon: '🪷',
    bg: 'linear-gradient(145deg,#7d1f3d,#4a1024)',
  },
  {
    id: 'engagement',
    label: 'Engagements',
    shortLabel: 'Engagement',
    hindiLabel: 'सगाई',
    tagline: 'Ring ceremonies, Roka & cocktail celebrations',
    icon: '💍',
    bg: 'linear-gradient(145deg,#9c2d5e,#561534)',
  },
  {
    id: 'birthday',
    label: 'Birthdays',
    shortLabel: 'Birthday',
    hindiLabel: 'जन्मदिन',
    tagline: 'Playful animated invites for kids & milestone birthdays',
    icon: '🎉',
    bg: 'linear-gradient(145deg,#5b3fd0,#ff5a8a)',
  },
  {
    id: 'anniversary',
    label: '25th & 50th Anniversaries',
    shortLabel: 'Anniversary',
    hindiLabel: 'वर्षगांठ',
    tagline: 'Silver, Golden Jubilee & milestone family dinners',
    icon: '✨',
    bg: 'linear-gradient(145deg,#1f5c41,#10182f)',
  },
  {
    id: 'housewarming',
    label: 'Housewarmings',
    shortLabel: 'Housewarming',
    hindiLabel: 'गृह प्रवेश',
    tagline: 'Griha Pravesh poojas & new home inaugurations',
    icon: '🏡',
    bg: 'linear-gradient(145deg,#c45b1a,#6e280b)',
  },
  {
    id: 'celebration',
    label: 'Other Celebrations',
    shortLabel: 'Celebration',
    hindiLabel: 'उत्सव',
    tagline: 'Naming ceremonies, poojas, retirements & gatherings',
    icon: '🪔',
    bg: 'linear-gradient(145deg,#1f5c6b,#123540)',
  },
];

export const OCCASION_IDS: Occasion[] = OCCASIONS.map((o) => o.id);

export const OCCASION_LABEL: Record<Occasion, string> = Object.fromEntries(
  OCCASIONS.map((o) => [o.id, o.shortLabel]),
) as Record<Occasion, string>;

export const isOccasion = (v: unknown): v is Occasion =>
  typeof v === 'string' && OCCASION_IDS.includes(v as Occasion);

export const isCoupleOccasion = (o: Occasion): boolean =>
  o === 'wedding' || o === 'anniversary' || o === 'engagement';
