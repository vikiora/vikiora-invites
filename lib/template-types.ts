export type { TemplateMeta, TemplateTier } from './occasions';

export type TemplateRecord = {
  id: string;
  name: string;
  occasion: import('./types').Occasion;
  tier: import('./occasions').TemplateTier;
  description: string;
  colors: string[];
  html: string;
};
