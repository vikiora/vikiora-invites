export type NormalizedPhone = {
  /** Normalized E.164 digits without "+" (e.g. "919876543210") or cleaned raw text if invalid */
  normalized: string;
  valid: boolean;
};

/**
 * Normalizes a phone number to E.164 digits WITHOUT "+":
 * - Strips spaces, dashes, brackets, dots, and "+"
 * - Strips leading 0 (e.g. 09876543210 -> 9876543210)
 * - If 10 digits, prefixes defaultCountryCode (default "91")
 * - Valid if final length is 11-15 digits (or 10-15 when country code is 1 digit)
 */
export function normalizeWhatsAppNumber(
  raw: string | null | undefined,
  defaultCountryCode = '91',
): NormalizedPhone {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return { normalized: '', valid: false };

  const cc = (defaultCountryCode || '91').replace(/\D/g, '') || '91';
  const hasPlus = trimmed.startsWith('+');
  let digits = trimmed.replace(/\D/g, '');
  if (!digits) return { normalized: trimmed, valid: false };

  // Strip international 00 prefix (e.g. 00919876543210 -> 919876543210)
  if (!hasPlus && digits.startsWith('00') && digits.length > 10) {
    digits = digits.slice(2);
  }
  // Strip single trunk leading 0 (e.g. 09876543210 -> 9876543210)
  if (!hasPlus && digits.startsWith('0')) {
    digits = digits.replace(/^0+/, '');
  }
  // Prefix default country code for local 10-digit numbers
  if (!hasPlus && digits.length === 10) {
    digits = `${cc}${digits}`;
  }

  const valid = digits.length >= 11 && digits.length <= 15;
  return {
    normalized: valid ? digits : trimmed,
    valid,
  };
}

/** Formats E.164 digits for display (e.g. "919876543210" -> "+91 9876543210"). */
export function formatPhoneDisplay(phone: string | null | undefined): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return `+${digits}`;
}

export type ParsedGuestInput = {
  guestName: string;
  whatsappNumber: string;
  phoneValid: boolean;
  isDuplicate?: boolean;
  sideGroup: string;
  maxHeadcount: number;
  customNote: string;
};

export const SAMPLE_GUESTS_ROWS: (string | number)[][] = [
  ['Name', 'Phone', 'Group/Side', 'Headcount Allowed', 'Note'],
  ['Mr. Rajesh Sharma & Family', '9876543210', 'Groom Side', 4, 'Room 204 booked at Taj'],
  ['Mrs. Meera Iyer & Family', '+91 98450 12345', 'Bride Side', 3, 'Join us early for Haldi'],
  ['Ananya Rao', '09900112233', 'Friends', 2, ''],
];

export const SAMPLE_GUESTS_CSV = SAMPLE_GUESTS_ROWS.map((row) =>
  row
    .map((cell) => {
      const s = String(cell ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    })
    .join(','),
).join('\n');

export const DEFAULT_GROUPS = ['Groom Side', 'Bride Side', 'VIP', 'Family', 'Friends', 'Colleagues'];

/** RFC-4180 aware single CSV/TSV line splitter. */
function splitLine(line: string, sep: '\t' | ','): string[] {
  if (sep === '\t') return line.split('\t').map((c) => c.trim().replace(/^"|"$/g, ''));
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

const NAME_HEADERS = /^(guest\s*name|name|full\s*name|family|guest)$/i;
const PHONE_HEADERS = /^(whatsapp(\s*number|\s*no\.?)?|phone(\s*number)?|mobile(\s*number|\s*no\.?)?|contact|number)$/i;
const GROUP_HEADERS = /^(side\s*\/?\s*group|group\s*\/?\s*side|side|group|category|relationship|relation)$/i;
const HEADCOUNT_HEADERS = /^(headcount(\s*allowed)?|max\s*headcount|seats?|guests?\s*allowed|count|allowed|party\s*size)$/i;
const NOTE_HEADERS = /^(custom\s*note|note|notes|message|vip\s*note|remarks?)$/i;

export function clampHeadcount(val: unknown, fallback = 1): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(20, Math.max(1, Math.round(n)));
}

/**
 * Parses 2D string rows (from CSV, TSV paste, or SheetJS Excel sheet) into normalized guests.
 * Automatically detects headers case-insensitively and flags invalid numbers and duplicates.
 */
export function parseGuestRows(
  rows: string[][],
  defaultCountryCode = '91',
  existingPhones: Iterable<string> = [],
): ParsedGuestInput[] {
  const cleanRows = rows
    .map((r) => r.map((c) => String(c ?? '').trim()))
    .filter((r) => r.some((c) => c.length > 0));
  if (!cleanRows.length) return [];

  let nameIdx = 0;
  let phoneIdx = 1;
  let groupIdx = 2;
  let headcountIdx = -1;
  let noteIdx = 3;
  let startRow = 0;

  const header = cleanRows[0];
  const matchedHeader = header.some((h) => NAME_HEADERS.test(h) || PHONE_HEADERS.test(h));
  if (matchedHeader) {
    startRow = 1;
    nameIdx = header.findIndex((h) => NAME_HEADERS.test(h));
    phoneIdx = header.findIndex((h) => PHONE_HEADERS.test(h));
    groupIdx = header.findIndex((h) => GROUP_HEADERS.test(h));
    headcountIdx = header.findIndex((h) => HEADCOUNT_HEADERS.test(h));
    noteIdx = header.findIndex((h) => NOTE_HEADERS.test(h));
    if (nameIdx < 0) nameIdx = 0;
    if (phoneIdx < 0) phoneIdx = nameIdx === 0 ? 1 : 0;
  }

  const seen = new Set<string>();
  for (const p of existingPhones) {
    const d = (p || '').replace(/\D/g, '');
    if (d) seen.add(d);
  }

  const result: ParsedGuestInput[] = [];
  for (let i = startRow; i < cleanRows.length; i++) {
    const r = cleanRows[i];
    const guestName = (r[nameIdx] ?? '').replace(/\s+/g, ' ').trim().slice(0, 100);
    if (!guestName) continue;
    const rawPhone = phoneIdx >= 0 ? (r[phoneIdx] ?? '') : '';
    const { normalized, valid } = normalizeWhatsAppNumber(rawPhone, defaultCountryCode);
    const sideGroup = groupIdx >= 0 ? (r[groupIdx] ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) : '';
    const maxHeadcount = headcountIdx >= 0 ? clampHeadcount(r[headcountIdx], 1) : 1;
    const customNote = noteIdx >= 0 ? (r[noteIdx] ?? '').replace(/\s+/g, ' ').trim().slice(0, 200) : '';

    const isDuplicate = valid && seen.has(normalized);
    if (valid) seen.add(normalized);

    result.push({
      guestName,
      whatsappNumber: normalized,
      phoneValid: valid,
      isDuplicate,
      sideGroup,
      maxHeadcount,
      customNote,
    });
  }
  return result;
}

/** Parses pasted text from Excel/Google Sheets (tab-separated) or CSV text (comma-separated). */
export function parseDelimitedGuests(
  text: string,
  defaultCountryCode = '91',
  existingPhones: Iterable<string> = [],
): ParsedGuestInput[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (!lines.length) return [];
  const sep: '\t' | ',' = lines.some((l) => l.includes('\t')) ? '\t' : ',';
  const rows = lines.map((l) => splitLine(l, sep));
  return parseGuestRows(rows, defaultCountryCode, existingPhones);
}

/** Generates the short, non-guessable guest invite URL: https://invites.vikiora.com/r/{token} */
export function buildTokenInviteUrl(origin: string, token: string): string {
  const base = origin.replace(/\/$/, '');
  return `${base}/r/${encodeURIComponent(token)}`;
}

/** Backwards-compatible alias that prefers /r/{token} when token is present. */
export function buildPersonalizedInviteUrl(
  origin: string,
  slug: string,
  guestName: string,
  tokenOrId?: string,
): string {
  if (tokenOrId && !/^\d+$/.test(tokenOrId)) {
    return buildTokenInviteUrl(origin, tokenOrId);
  }
  const base = origin.replace(/\/$/, '');
  const params = new URLSearchParams();
  params.set('guest', guestName);
  if (tokenOrId) params.set('gid', tokenOrId);
  return `${base}/invite/${slug}?${params.toString()}`;
}

export const DEFAULT_WHATSAPP_TEMPLATE = `Hi {guest_name}! 🎉 {host_names} warmly invite you to {event_title} on {event_date}.
View the invitation & RSVP here: {invite_link}`;

export const WHATSAPP_VARIABLES = [
  '{guest_name}',
  '{host_names}',
  '{event_title}',
  '{event_date}',
  '{invite_link}',
  '{custom_note}',
] as const;

export function validateMessageTemplate(template: string): { ok: boolean; error?: string } {
  const trimmed = (template || '').trim();
  if (!trimmed) return { ok: false, error: 'Message template cannot be empty.' };
  if (!trimmed.includes('{invite_link}')) {
    return { ok: false, error: 'Message template must include {invite_link} so guests receive their invitation link.' };
  }
  return { ok: true };
}

/** Substitutes placeholders with full Unicode (Kannada, Hindi, etc.) and emoji support. */
export function renderWhatsAppMessage(
  template: string,
  vars: {
    guestName: string;
    hostNames?: string;
    eventTitle: string;
    eventDate?: string;
    customNote?: string | null;
    inviteLink: string;
  },
): string {
  const note = (vars.customNote || '').trim();
  const rendered = template
    .replaceAll('{guest_name}', vars.guestName)
    .replaceAll('{host_names}', (vars.hostNames || vars.eventTitle).trim())
    .replaceAll('{event_title}', vars.eventTitle)
    .replaceAll('{event_date}', (vars.eventDate || '').trim())
    .replaceAll('{invite_link}', vars.inviteLink)
    .replaceAll('{custom_note}', note);

  return rendered
    .replace(/\s+on\s*\./g, '.')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Builds a zero-cost 1-click personal WhatsApp link: https://wa.me/{phone}?text={encoded} */
export function buildWaMeUrl(phone: string | null | undefined, message: string): string {
  const digits = (phone || '').replace(/\D+/g, '');
  const target = digits ? `https://wa.me/${digits}` : 'https://wa.me/';
  return `${target}?text=${encodeURIComponent(message)}`;
}

const CRAWLER_UA_RE =
  /(whatsapp|facebookexternalhit|facebot|slackbot|twitterbot|linkedinbot|telegrambot|discordbot|pinterest|googlebot|bingbot|applebot|duckduckbot|yandexbot|baiduspider|embedly|vkshare|outbrain|crawler|spider|preview|headlesschrome|lighthouse)/i;

/** Returns true for link-preview crawlers & bots so open tracking only counts real human visits. */
export function isLinkPreviewCrawler(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  return CRAWLER_UA_RE.test(userAgent);
}

export type GuestDeliveryStatus =
  | 'rsvp_yes'
  | 'rsvp_no'
  | 'rsvp_maybe'
  | 'opened'
  | 'sent'
  | 'not_sent';

export function deriveGuestStatus(g: {
  reply?: string | null;
  opens?: number;
  sentAt?: string | null;
}): GuestDeliveryStatus {
  if (g.reply === 'yes' || g.reply === 'attending') return 'rsvp_yes';
  if (g.reply === 'no' || g.reply === 'not_attending') return 'rsvp_no';
  if (g.reply === 'maybe') return 'rsvp_maybe';
  if ((g.opens ?? 0) > 0) return 'opened';
  if (g.sentAt) return 'sent';
  return 'not_sent';
}
