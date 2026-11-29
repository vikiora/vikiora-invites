import type { InviteConfig, Occasion } from './types';

/** How the invitation opens. Each value has its own animation in components/Gate.tsx and components/gates.css. */
export type GateKind =
  | 'seal' | 'curtain' | 'confetti' | 'envelope' | 'boarding' | 'doors' | 'phone'
  | 'reel' | 'timeline' | 'floral' | 'mandala';

export type Theme = {
  bg: string; bg2: string; paper: string; ink: string; muted: string;
  accent: string; accent2: string; gold: string;
  display: string; body: string;
  gate: GateKind;
  /** Background behind the opening animation (any CSS background). */
  gateBg: string;
  petals: { shape: 'petal' | 'confetti' | 'sparkle'; colors: string[] };
};

export type Template = {
  id: string;
  name: string;
  occasion: Occasion;
  /** One line shown on the template cards. */
  blurb: string;
  theme: Theme;
  /** Sample details shown on the demo page and in the form preview where a field is still empty. */
  sample: InviteConfig;
};
