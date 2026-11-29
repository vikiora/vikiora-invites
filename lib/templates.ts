// Template registry. To add a template: create data/templates/<id>.ts (copy any existing file),
// then import it below and add it to TEMPLATES. Counts, category cards, and filters update automatically.
import type { Occasion } from './types';
import type { Template } from './template-types';
import royalRose from '@/data/templates/royal-rose';
import royalEnvelope from '@/data/templates/royal-envelope';
import boardingPass from '@/data/templates/boarding-pass';
import palaceDoors from '@/data/templates/palace-doors';
import lockScreen from '@/data/templates/lock-screen';
import ivoryMinimal from '@/data/templates/ivory-minimal';
import saveTheDateReel from '@/data/templates/save-the-date-reel';
import loveStoryTimeline from '@/data/templates/love-story-timeline';
import floralGarden from '@/data/templates/floral-garden';
import mandalaGold from '@/data/templates/mandala-gold';
import confettiParty from '@/data/templates/confetti-party';
import goldenYears from '@/data/templates/golden-years';
import goldenJubilee from '@/data/templates/golden-jubilee';
import grihaPravesh from '@/data/templates/griha-pravesh';
import ringCeremony from '@/data/templates/ring-ceremony';
import festiveGathering from '@/data/templates/festive-gathering';

export type { Template, Theme, GateKind } from './template-types';

export type OccasionMeta = {
  id: Occasion;
  label: string;
  shortLabel: string;
  hindiLabel: string;
  tagline: string;
  icon: string;
  bg: string;
};

/** Single source of truth for all supported occasion categories. */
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

export const TEMPLATES: Template[] = [
  royalRose, royalEnvelope, boardingPass, palaceDoors, lockScreen, ivoryMinimal,
  saveTheDateReel, loveStoryTimeline, floralGarden, mandalaGold,
  ringCeremony,
  confettiParty,
  goldenYears, goldenJubilee,
  grihaPravesh,
  festiveGathering,
];

export const getTemplate = (id: string) => TEMPLATES.find((t) => t.id === id);
export const templatesFor = (o: Occasion) => TEMPLATES.filter((t) => t.occasion === o);
