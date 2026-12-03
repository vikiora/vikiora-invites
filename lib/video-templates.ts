import type { Occasion } from './types';

export type ScrollTextBox = {
  /** Percentage coordinates relative to the 16:9 video frame */
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
  rotateDeg: number;
  inkColor: string;
  accentColor: string;
};

export type VideoTemplateMeta = {
  id: string;
  name: string;
  occasion: Occasion;
  badge: string;
  description: string;
  videoUrl: string;
  durationSec: number;
  revealAtSec: number;
  previewFrameSec: number;
  priceInr: number;
  comboAddonInr: number;
  defaultPairedHtmlTemplate: string;
  colors: string[];
  scrollBox: ScrollTextBox;
  defaults: {
    blessing: string;
    name1: string;
    name2: string;
    guestName: string;
    dateText: string;
    timeText: string;
    venueName: string;
  };
};

/**
 * Centralized Video Invitation Templates registry (JSON-manifest style, like InviteMaker.in).
 * Add new MP4 video templates here with their exact scroll/card overlay coordinates & reveal timing.
 */
export const VIDEO_TEMPLATES: VideoTemplateMeta[] = [
  {
    id: 'ganesha-blessing-scroll',
    name: 'Ganesha Blessing Scroll',
    occasion: 'wedding',
    badge: '3D Temple Animation · 9s HD',
    description:
      'Mushak carries a golden scroll to Baby Ganesha, who unties the ribbon and unrolls the parchment to reveal your live names, date, and venue.',
    videoUrl: '/videos/ganesha-scroll.mp4',
    durationSec: 9,
    revealAtSec: 6.7,
    previewFrameSec: 8.5,
    priceInr: 199,
    comboAddonInr: 299,
    defaultPairedHtmlTemplate: 'royal-durbar',
    colors: ['#7c1f14', '#d49b38', '#fdf4e3'],
    scrollBox: {
      leftPct: 34,
      topPct: 33,
      widthPct: 40,
      heightPct: 50,
      rotateDeg: -1.2,
      inkColor: '#4a130b',
      accentColor: '#8f3a10',
    },
    defaults: {
      blessing: '॥ श्री गणेशाय नमः ॥',
      name1: 'Aarav',
      name2: 'Ananya',
      guestName: '',
      dateText: 'Fri, 12 Feb 2027',
      timeText: '8:00 PM',
      venueName: 'Raj Vilas Palace, Jaipur',
    },
  },
];

export function getVideoTemplates(): VideoTemplateMeta[] {
  return VIDEO_TEMPLATES;
}

export function getVideoTemplate(id: string): VideoTemplateMeta | undefined {
  return VIDEO_TEMPLATES.find((v) => v.id === id);
}
