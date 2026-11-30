export type NormalizedPhone = {
  /** Normalized E.164-like string (+919876543210) or cleaned raw text if invalid */
  normalized: string;
  valid: boolean;
};

/**
 * Strips spaces, dashes, parentheses, and dots.
 * If 10-digit Indian mobile number -> automatically prepends +91.
 * Flags numbers outside 10-15 digits as invalid so hosts can fix inline.
 */
export function normalizeWhatsAppNumber(raw: string | null | undefined): NormalizedPhone {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return { normalized: '', valid: false };
  const hasPlus = trimmed.startsWith('+');
  let digits = trimmed.replace(/\D/g, '');
  if (!digits) return { normalized: trimmed, valid: false };

  if (!hasPlus && digits.length === 11 && digits.startsWith('0')) {
    digits = '91' + digits.slice(1);
  } else if (!hasPlus && digits.length === 10) {
    digits = '91' + digits;
  }

  const valid = digits.length >= 11 && digits.length <= 15;
  return {
    normalized: valid ? `+${digits}` : trimmed,
    valid,
  };
}

export type ParsedGuestInput = {
  guestName: string;
  whatsappNumber: string;
  phoneValid: boolean;
  sideGroup: string;
  customNote: string;
};

export const SAMPLE_GUESTS_CSV = [
  'Guest Name,WhatsApp Number,Side / Group,Custom Note',
  '"Mr. Rajesh Sharma & Family",9876543210,Groom Side,"Room 204 booked at Taj"',
  '"Mrs. Meera Iyer & Family",9845012345,Bride Side,"Join us early for Haldi"',
].join('\n');

export const DEFAULT_GROUPS = ['Groom Side', 'Bride Side', 'VIP', 'Family', 'Colleagues'];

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
const GROUP_HEADERS = /^(side\s*\/?\s*group|side|group|category|relationship|relation)$/i;
const NOTE_HEADERS = /^(custom\s*note|note|notes|message|vip\s*note|remarks?)$/i;

/**
 * Parses 2D string rows (from CSV, TSV paste, or SheetJS Excel sheet) into normalized guests.
 * Automatically detects and maps headers case-insensitively.
 */
export function parseGuestRows(rows: string[][]): ParsedGuestInput[] {
  const cleanRows = rows
    .map((r) => r.map((c) => String(c ?? '').trim()))
    .filter((r) => r.some((c) => c.length > 0));
  if (!cleanRows.length) return [];

  let nameIdx = 0;
  let phoneIdx = 1;
  let groupIdx = 2;
  let noteIdx = 3;
  let startRow = 0;

  const header = cleanRows[0];
  const matchedHeader = header.some((h) => NAME_HEADERS.test(h) || PHONE_HEADERS.test(h));
  if (matchedHeader) {
    startRow = 1;
    nameIdx = header.findIndex((h) => NAME_HEADERS.test(h));
    phoneIdx = header.findIndex((h) => PHONE_HEADERS.test(h));
    groupIdx = header.findIndex((h) => GROUP_HEADERS.test(h));
    noteIdx = header.findIndex((h) => NOTE_HEADERS.test(h));
    if (nameIdx < 0) nameIdx = 0;
    if (phoneIdx < 0) phoneIdx = nameIdx === 0 ? 1 : 0;
  }

  const result: ParsedGuestInput[] = [];
  for (let i = startRow; i < cleanRows.length; i++) {
    const r = cleanRows[i];
    const guestName = (r[nameIdx] ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!guestName) continue;
    const rawPhone = phoneIdx >= 0 ? (r[phoneIdx] ?? '') : '';
    const { normalized, valid } = normalizeWhatsAppNumber(rawPhone);
    const sideGroup = groupIdx >= 0 ? (r[groupIdx] ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) : '';
    const customNote = noteIdx >= 0 ? (r[noteIdx] ?? '').replace(/\s+/g, ' ').trim().slice(0, 200) : '';
    result.push({
      guestName,
      whatsappNumber: normalized,
      phoneValid: valid,
      sideGroup,
      customNote,
    });
  }
  return result;
}

/** Parses pasted text from Excel/Google Sheets (tab-separated) or CSV text (comma-separated). */
export function parseDelimitedGuests(text: string): ParsedGuestInput[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (!lines.length) return [];
  const sep: '\t' | ',' = lines.some((l) => l.includes('\t')) ? '\t' : ',';
  const rows = lines.map((l) => splitLine(l, sep));
  return parseGuestRows(rows);
}

/** Generates the canonical personalized invitation link for a guest. */
export function buildPersonalizedInviteUrl(
  origin: string,
  slug: string,
  guestName: string,
  guestId?: string,
): string {
  const base = origin.replace(/\/$/, '');
  const params = new URLSearchParams();
  params.set('guest', guestName);
  if (guestId) params.set('gid', guestId);
  return `${base}/invite/${slug}?${params.toString()}`;
}

export const DEFAULT_WHATSAPP_TEMPLATE = `Namaste {guest_name}! 🙏

You are warmly invited to {event_title}.
{custom_note}
Please open your personalized digital invitation & RSVP here:
{invite_link}`;

export const WHATSAPP_VARIABLES = [
  '{guest_name}',
  '{event_title}',
  '{custom_note}',
  '{invite_link}',
] as const;

/** Substitutes {guest_name}, {event_title}, {custom_note}, {invite_link} cleanly. */
export function renderWhatsAppMessage(
  template: string,
  vars: {
    guestName: string;
    eventTitle: string;
    customNote?: string | null;
    inviteLink: string;
  },
): string {
  const note = (vars.customNote || '').trim();
  const rendered = template
    .replaceAll('{guest_name}', vars.guestName)
    .replaceAll('{event_title}', vars.eventTitle)
    .replaceAll('{invite_link}', vars.inviteLink)
    .replaceAll('{custom_note}', note);

  // Clean up blank lines left behind when {custom_note} is empty
  return rendered
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Builds a zero-cost 1-click personal WhatsApp sender link (https://wa.me/<digits>?text=...). */
export function buildWaMeUrl(phone: string | null | undefined, message: string): string {
  const digits = (phone || '').replace(/\D+/g, '');
  const target = digits ? `https://wa.me/${digits}` : 'https://wa.me/';
  return `${target}?text=${encodeURIComponent(message)}`;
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
  if (g.reply === 'yes') return 'rsvp_yes';
  if (g.reply === 'no') return 'rsvp_no';
  if (g.reply === 'maybe') return 'rsvp_maybe';
  if ((g.opens ?? 0) > 0) return 'opened';
  if (g.sentAt) return 'sent';
  return 'not_sent';
}
