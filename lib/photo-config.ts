import type { Occasion } from './types';

export type PhotoCategoryId =
  | 'bride'
  | 'groom'
  | 'bride_parents'
  | 'groom_parents'
  | 'couple'
  | 'family';

export type PhotoCategorySpec = {
  id: PhotoCategoryId;
  label: string;
  shortLabel: string;
  description: string;
  min: number;
  max: number;
  required: false;
  /** Prefix used for standardized serial filenames, e.g. BRIDE_001.jpg */
  filePrefix: string;
  /** R2 object folder name under customers/{customerId}/invitations/{invId}/ */
  r2Folder: string;
};

export const PHOTO_CATEGORIES: PhotoCategorySpec[] = [
  {
    id: 'bride',
    label: 'Bride Photos',
    shortLabel: 'Bride',
    description: 'Solo portraits of the bride (optional, up to 3).',
    min: 0,
    max: 3,
    required: false,
    filePrefix: 'BRIDE',
    r2Folder: 'bride',
  },
  {
    id: 'groom',
    label: 'Groom Photos',
    shortLabel: 'Groom',
    description: 'Solo portraits of the groom (optional, up to 3).',
    min: 0,
    max: 3,
    required: false,
    filePrefix: 'GROOM',
    r2Folder: 'groom',
  },
  {
    id: 'bride_parents',
    label: "Bride's Parents",
    shortLabel: "Bride's Parents",
    description: "Portraits of the bride's parents & elders (optional, up to 3).",
    min: 0,
    max: 3,
    required: false,
    filePrefix: 'BRIDE_PARENT',
    r2Folder: 'bride-parents',
  },
  {
    id: 'groom_parents',
    label: "Groom's Parents",
    shortLabel: "Groom's Parents",
    description: "Portraits of the groom's parents & elders (optional, up to 3).",
    min: 0,
    max: 3,
    required: false,
    filePrefix: 'GROOM_PARENT',
    r2Folder: 'groom-parents',
  },
  {
    id: 'couple',
    label: 'Couple Photos',
    shortLabel: 'Couple',
    description: 'Pre-wedding or engagement portraits together (optional, up to 3).',
    min: 0,
    max: 3,
    required: false,
    filePrefix: 'COUPLE',
    r2Folder: 'couple',
  },
  {
    id: 'family',
    label: 'Family / Group Photos',
    shortLabel: 'Family / Group',
    description: 'Warm family and group celebration photos (optional, up to 5).',
    min: 0,
    max: 5,
    required: false,
    filePrefix: 'FAMILY',
    r2Folder: 'family',
  },
];

export const PHOTO_CATEGORY_MAP: Record<PhotoCategoryId, PhotoCategorySpec> = Object.fromEntries(
  PHOTO_CATEGORIES.map((c) => [c.id, c]),
) as Record<PhotoCategoryId, PhotoCategorySpec>;

export function isPhotoCategory(v: unknown): v is PhotoCategoryId {
  return typeof v === 'string' && v in PHOTO_CATEGORY_MAP;
}

export type TemplateSceneSlot = {
  sceneId: string;
  slotId: string;
  title: string;
  category: PhotoCategoryId;
  aspectRatio: '4:5' | '16:9' | '1:1' | '4:3';
  allowMultiple: boolean;
  maxAssigned: number;
  allowReuse: boolean;
  fallbackBehavior: string;
};

export type TemplatePhotoProfile = {
  templateId: string;
  categories: PhotoCategoryId[];
  maxPerCategory: Partial<Record<PhotoCategoryId, number>>;
  scenes: TemplateSceneSlot[];
};

const WEDDING_SCENES: TemplateSceneSlot[] = [
  {
    sceneId: 'bride_intro',
    slotId: 'slot_bride_intro',
    title: 'Bride Introduction',
    category: 'bride',
    aspectRatio: '4:5',
    allowMultiple: false,
    maxAssigned: 1,
    allowReuse: true,
    fallbackBehavior: 'Decorative floral crest & animated calligraphy',
  },
  {
    sceneId: 'groom_intro',
    slotId: 'slot_groom_intro',
    title: 'Groom Introduction',
    category: 'groom',
    aspectRatio: '4:5',
    allowMultiple: false,
    maxAssigned: 1,
    allowReuse: true,
    fallbackBehavior: 'Royal monogram emblem & animated border',
  },
  {
    sceneId: 'couple_showcase',
    slotId: 'slot_couple_showcase',
    title: 'Couple Introduction',
    category: 'couple',
    aspectRatio: '4:5',
    allowMultiple: true,
    maxAssigned: 3,
    allowReuse: true,
    fallbackBehavior: 'Animated initials medallion & theme arch',
  },
  {
    sceneId: 'bride_family',
    slotId: 'slot_bride_family',
    title: "Bride's Family Scene",
    category: 'bride_parents',
    aspectRatio: '4:3',
    allowMultiple: false,
    maxAssigned: 1,
    allowReuse: true,
    fallbackBehavior: 'Elegant family blessing typography card',
  },
  {
    sceneId: 'groom_family',
    slotId: 'slot_groom_family',
    title: "Groom's Family Scene",
    category: 'groom_parents',
    aspectRatio: '4:3',
    allowMultiple: false,
    maxAssigned: 1,
    allowReuse: true,
    fallbackBehavior: 'Elegant family blessing typography card',
  },
  {
    sceneId: 'family_celebration',
    slotId: 'slot_family_celebration',
    title: 'Family Celebration Gallery',
    category: 'family',
    aspectRatio: '4:3',
    allowMultiple: true,
    maxAssigned: 5,
    allowReuse: false,
    fallbackBehavior: 'Gracefully omitted (zero empty boxes)',
  },
];

const COUPLE_MILESTONE_SCENES: TemplateSceneSlot[] = [
  {
    sceneId: 'couple_showcase',
    slotId: 'slot_couple_showcase',
    title: 'Couple Spotlight',
    category: 'couple',
    aspectRatio: '4:5',
    allowMultiple: true,
    maxAssigned: 3,
    allowReuse: true,
    fallbackBehavior: 'Animated monogram & milestone emblem',
  },
  {
    sceneId: 'family_celebration',
    slotId: 'slot_family_celebration',
    title: 'Family Moments',
    category: 'family',
    aspectRatio: '4:3',
    allowMultiple: true,
    maxAssigned: 5,
    allowReuse: false,
    fallbackBehavior: 'Gracefully omitted (zero empty boxes)',
  },
];

const FAMILY_ONLY_SCENES: TemplateSceneSlot[] = [
  {
    sceneId: 'family_celebration',
    slotId: 'slot_family_celebration',
    title: 'Celebration Moments Gallery',
    category: 'family',
    aspectRatio: '4:3',
    allowMultiple: true,
    maxAssigned: 5,
    allowReuse: false,
    fallbackBehavior: 'Decorative festive illustration (zero empty boxes)',
  },
];

/**
 * Dynamically resolves template-specific photo requirements & scene slots.
 * Customers are only asked to upload categories their selected template actually uses.
 */
export function getTemplatePhotoProfile(templateId: string, occasion: Occasion): TemplatePhotoProfile {
  if (occasion === 'wedding') {
    return {
      templateId,
      categories: ['bride', 'groom', 'bride_parents', 'groom_parents', 'couple', 'family'],
      maxPerCategory: { bride: 3, groom: 3, bride_parents: 3, groom_parents: 3, couple: 3, family: 5 },
      scenes: WEDDING_SCENES,
    };
  }
  if (occasion === 'engagement' || occasion === 'anniversary') {
    return {
      templateId,
      categories: ['couple', 'family'],
      maxPerCategory: { couple: 3, family: 5 },
      scenes: COUPLE_MILESTONE_SCENES,
    };
  }
  return {
    templateId,
    categories: ['family'],
    maxPerCategory: { family: 5 },
    scenes: FAMILY_ONLY_SCENES,
  };
}

/**
 * Generates standardized category-based serial filenames preserving original extension.
 * Examples: BRIDE_001.jpg, GROOM_002.png, BRIDE_PARENT_001.webp, FAMILY_003.jpg
 */
export function formatSerialFilename(
  category: PhotoCategoryId | 'video',
  serialNo: number,
  origFilename: string,
): string {
  const rawExt = (origFilename.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const allowed = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'mp4', 'webm'];
  const ext = allowed.includes(rawExt) ? rawExt : category === 'video' ? 'mp4' : 'jpg';
  const prefix = category === 'video' ? 'INVITE_VIDEO' : PHOTO_CATEGORY_MAP[category].filePrefix;
  const padded = String(Math.max(1, serialNo)).padStart(3, '0');
  return `${prefix}_${padded}.${ext}`;
}

/** Builds organized R2 object keys: customers/{customerId}/invitations/{invId}/{folder}/{stdFilename} */
export function buildR2MediaKey(
  customerId: string | number | null | undefined,
  invitationUid: string,
  category: PhotoCategoryId | 'video',
  stdFilename: string,
): string {
  const cust = customerId ? String(customerId).replace(/[^A-Za-z0-9_-]/g, '') : 'guest';
  const inv = invitationUid.replace(/[^A-Za-z0-9_-]/g, '');
  const folder = category === 'video' ? 'videos' : PHOTO_CATEGORY_MAP[category].r2Folder;
  return `customers/${cust}/invitations/${inv}/${folder}/${stdFilename}`;
}

/** Strict 15-day post-wedding R2 cleanup date: Wedding/Event Date + 15 days. */
export const R2_RETENTION_DAYS = 15;
export function computeR2CleanupDate(lastEventDate: Date | string | null | undefined): Date {
  const base = lastEventDate ? new Date(lastEventDate) : new Date();
  const valid = Number.isNaN(base.getTime()) ? new Date() : base;
  return new Date(valid.getTime() + R2_RETENTION_DAYS * 86_400_000);
}

/** Auto-suggests scene assignments strictly from matching categories (never unrelated categories). */
export function suggestSceneAssignments(
  profile: TemplatePhotoProfile,
  mediaList: Array<{ id: string; category: string; sortOrder: number }>,
): Array<{ sceneId: string; slotId: string; mediaId: string; sortOrder: number }> {
  const suggestions: Array<{ sceneId: string; slotId: string; mediaId: string; sortOrder: number }> = [];
  for (const scene of profile.scenes) {
    const matching = mediaList
      .filter((m) => m.category === scene.category)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .slice(0, scene.maxAssigned);
    matching.forEach((m, idx) => {
      suggestions.push({
        sceneId: scene.sceneId,
        slotId: scene.slotId,
        mediaId: m.id,
        sortOrder: idx,
      });
    });
  }
  return suggestions;
}
