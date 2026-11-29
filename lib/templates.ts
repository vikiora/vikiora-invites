// Template registry. To add a template: create data/templates/<id>.ts (copy any existing file),
// then import it below and add it to the list. Nothing else needs to change.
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

export type { Template, Theme, GateKind } from './template-types';

export const TEMPLATES: Template[] = [
  royalRose, royalEnvelope, boardingPass, palaceDoors, lockScreen, ivoryMinimal,
  saveTheDateReel, loveStoryTimeline, floralGarden, mandalaGold,
  confettiParty, goldenYears,
];

export const getTemplate = (id: string) => TEMPLATES.find((t) => t.id === id);
export const templatesFor = (o: Occasion) => TEMPLATES.filter((t) => t.occasion === o);
export const OCCASION_LABEL: Record<Occasion, string> = { wedding: 'Wedding', birthday: 'Birthday', anniversary: 'Anniversary' };
