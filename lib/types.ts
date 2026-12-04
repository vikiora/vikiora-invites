export type Occasion = 'wedding' | 'birthday' | 'anniversary' | 'housewarming' | 'engagement' | 'celebration';
export type PlanId = 'free' | 'silver' | 'gold' | 'platinum';
/** BCP 47 language tag (validated against lib/locale-registry.ts, defaults to 'en') */
export type Language = string;

export type EventItem = {
  name: string;
  when: string; // free text, e.g. "Thu, 11 Feb, 7:30 PM"
  /** Optional ISO date/time (e.g. "2027-02-11T19:30:00+05:30") for exact multi-function sorting */
  dateTime?: string;
  where: string;
  dressCode?: string;
};

export type InviteAddons = {
  /** +20 extra photo uploads (total 25) */
  extraPhotos?: boolean;
  /** Guest-list manager, personalized "Dear Guest" links & open tracking */
  guestList?: boolean;
  /** Discounted Wedding HTML + HD Video Invite bundle */
  videoBundle?: boolean;
  /** Optional paired video template ID when videoBundle is enabled */
  videoTemplateId?: string | null;
};

export type InviteConfig = {
  occasion: Occasion;
  template: string;
  language: Language;
  /** Optional ISO 3166-1 alpha-2 country code (e.g. 'IN', 'US', 'AE', 'FR') */
  country?: string;
  /** Optional resolved BCP 47 locale tag (e.g. 'kn-IN', 'ar-AE', 'en-US') */
  locale?: string;
  /** wedding and anniversary: [first partner, second partner]. birthday: [name] */
  names: string[];
  /** wedding only: [groom's parents, bride's parents] */
  parents?: string[];
  age?: number;
  hostLine?: string;
  /** ISO date and time with offset, for example 2027-02-12T20:30:00+05:30 */
  dateTime: string;
  venue: { name: string; address: string; mapQuery?: string };
  events: EventItem[];
  photos: string[];
  video?: string | null;
  music?: string | null;
  closingLine?: string;
  hashtag?: string;
  /** Optional paid add-ons selected for this invitation */
  addons?: InviteAddons;
};

export type InvitationStatus = 'ACTIVE' | 'EXPIRED';

export type InvitationRow = {
  id: string;
  public_uid: string;
  user_id?: string | null;
  slug: string;
  manage_key: string;
  template: string;
  occasion: Occasion;
  config: InviteConfig;
  plan: PlanId;
  status: InvitationStatus;
  event_title: string | null;
  owner_name: string | null;
  owner_phone: string | null;
  event_at: Date | null;
  last_event_at: Date | null;
  original_published_event_at: Date | null;
  expires_at: Date | null;
  expired_at: Date | null;
  api_blasts_used?: number;
  created_at: Date;
  paid_at: Date | null;
  consent_at: Date | null;
};

export type GuestRow = {
  id: string;
  invitation_id: string;
  guest_contact_id?: string | null;
  name: string;
  relationship: string | null;
  phone: string | null;
  custom_note?: string | null;
  code: string;
  sent_at?: Date | null;
  sent_via?: string | null;
  created_at: Date;
};

export type GuestView = { name: string; relationship: string | null; code: string } | null;
