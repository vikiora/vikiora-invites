// Dynamic HTML template loader (server-only).
// Scans data/templates/*.html and parses each file's metadata header comment.
// Adding a new template = drop a .html file in data/templates/. Zero code edits needed.
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import type { InviteConfig, Language, Occasion } from './types';
import type { TemplateMeta, TemplateRecord, TemplateTier } from './template-types';
import { OCCASIONS, OCCASION_IDS, OCCASION_LABEL, isCoupleOccasion, isOccasion } from './occasions';
import { BUNDLED_TEMPLATE_FILES } from './templates.generated';

export { OCCASIONS, OCCASION_IDS, OCCASION_LABEL, isCoupleOccasion, isOccasion };
export type { TemplateMeta, TemplateRecord, TemplateTier };

const TEMPLATES_DIR = join(process.cwd(), 'data', 'templates');
const TIERS: TemplateTier[] = ['free', 'silver', 'gold', 'platinum'];
const DEFAULT_INCLUDED_PHOTOS = 5;

function defaultTemplatePrice(occasion: Occasion, tier: TemplateTier): number {
  if (tier === 'platinum') return 249;
  if (occasion === 'wedding') {
    if (tier === 'gold' || tier === 'silver') return 199;
    return 149;
  }
  if (occasion === 'anniversary' || occasion === 'engagement') return 149;
  return 99;
}

/** Computes a clean ~60% off anchor MRP ending in 99 (e.g., ₹99 -> ₹249, ₹149 -> ₹399, ₹199 -> ₹499, ₹249 -> ₹599). */
function computeOriginalPrice(priceInr: number): { originalPriceInr: number; discountPct: number } {
  if (priceInr <= 0) return { originalPriceInr: 0, discountPct: 0 };
  const raw = Math.ceil((priceInr / 0.4) / 50) * 50 - 1; // ~60% off, ending in 49 or 99
  const originalPriceInr = Math.max(priceInr + 100, raw);
  const discountPct = Math.round(((originalPriceInr - priceInr) / originalPriceInr) * 100);
  return { originalPriceInr, discountPct };
}

function parseHeader(fileName: string, html: string): TemplateRecord | null {
  const match = html.match(/^\s*<!--([\s\S]*?)-->/);
  if (!match) return null;
  const fields: Record<string, string> = {};
  for (const rawLine of match[1].split(/\r?\n/)) {
    const idx = rawLine.indexOf(':');
    if (idx === -1) continue;
    const key = rawLine.slice(0, idx).trim().toLowerCase();
    const val = rawLine.slice(idx + 1).trim();
    if (key && val) fields[key] = val;
  }

  const fallbackId = fileName.replace(/\.html$/i, '');
  const id = fields.id || fallbackId;
  const name = fields.name || id;
  const occasion: Occasion = isOccasion(fields.occasion) ? fields.occasion : 'wedding';
  const tier: TemplateTier = TIERS.includes(fields.tier as TemplateTier) ? (fields.tier as TemplateTier) : 'free';
  const description = fields.description || '';
  const colors = (fields.colors || '#7d1f3d, #b8893a, #fffaf3')
    .split(',')
    .map((c) => c.trim())
    .filter((c) => /^#[0-9a-f]{3,8}$/i.test(c));

  const parsedPrice = fields.price !== undefined ? Number(fields.price) : NaN;
  const priceInr = Number.isFinite(parsedPrice) && parsedPrice >= 0
    ? Math.round(parsedPrice)
    : defaultTemplatePrice(occasion, tier);
  const parsedOrig = fields.originalprice ? Number(fields.originalprice) : NaN;
  const computed = computeOriginalPrice(priceInr);
  const originalPriceInr = Number.isFinite(parsedOrig) && parsedOrig > priceInr
    ? Math.round(parsedOrig)
    : computed.originalPriceInr;
  const discountPct = priceInr > 0 && originalPriceInr > priceInr
    ? Math.round(((originalPriceInr - priceInr) / originalPriceInr) * 100)
    : 0;
  const parsedPhotos = fields.photos ? Number(fields.photos) : NaN;
  const includedPhotos = Number.isFinite(parsedPhotos) && parsedPhotos > 0
    ? Math.round(parsedPhotos)
    : DEFAULT_INCLUDED_PHOTOS;

  return {
    id,
    name,
    occasion,
    tier,
    priceInr,
    originalPriceInr,
    discountPct,
    includedPhotos,
    description,
    colors: colors.length ? colors : ['#7d1f3d', '#b8893a', '#fffaf3'],
    html,
  };
}

function loadAll(): TemplateRecord[] {
  const records: TemplateRecord[] = [];
  let files: string[] = [];
  try {
    files = readdirSync(TEMPLATES_DIR)
      .filter((f) => f.endsWith('.html'))
      .sort((a, b) => a.localeCompare(b));
  } catch {
    files = [];
  }

  if (files.length > 0) {
    for (const f of files) {
      try {
        const html = readFileSync(join(TEMPLATES_DIR, f), 'utf8');
        const rec = parseHeader(f, html);
        if (rec) records.push(rec);
      } catch { /* skip unreadable file */ }
    }
    if (records.length > 0) return records;
  }

  // Fallback for serverless runtimes (Cloudflare Workers) where data/templates is bundled at build time
  for (const entry of BUNDLED_TEMPLATE_FILES) {
    const rec = parseHeader(entry.fileName, entry.html);
    if (rec) records.push(rec);
  }
  return records;
}

export function getAllTemplateRecords(): TemplateRecord[] {
  return loadAll();
}

export function getTemplates(): TemplateMeta[] {
  return loadAll().map(({ id, name, occasion, tier, priceInr, originalPriceInr, discountPct, includedPhotos, description, colors }) => ({
    id, name, occasion, tier, priceInr, originalPriceInr, discountPct, includedPhotos, description, colors,
  }));
}

export function getTemplate(id: string): TemplateRecord | undefined {
  return loadAll().find((t) => t.id === id);
}

export function getTemplateHtml(id: string): string | undefined {
  return getTemplate(id)?.html;
}

export function getTemplateHtmlMap(): Record<string, string> {
  const map: Record<string, string> = {};
  for (const t of loadAll()) map[t.id] = t.html;
  return map;
}

export function templatesFor(o: Occasion): TemplateMeta[] {
  return getTemplates().filter((t) => t.occasion === o);
}

/** Realistic sample config for live demos and preview fallbacks, derived dynamically by occasion. */
export function defaultSampleFor(tpl: Pick<TemplateMeta, 'id' | 'occasion'>, lang: Language = 'en'): InviteConfig {
  const isHi = lang === 'hi';
  switch (tpl.occasion) {
    case 'birthday':
      return isHi
        ? {
            occasion: 'birthday', template: tpl.id, language: 'hi',
            names: ['कबीर'], age: 5,
            hostLine: 'केक, खेल और ढेर सारी मस्ती के लिए पधारें',
            dateTime: '2027-01-17T16:00:00+05:30',
            venue: { name: 'लिटिल स्टार्स प्ले हॉल', address: 'इंदिरानगर, बेंगलुरु, कर्नाटक 560038', mapQuery: 'Indiranagar Bengaluru' },
            events: [{ name: 'जन्मदिन समारोह', when: 'रविवार, 17 जनवरी, शाम 4:00 बजे', where: 'लिटिल स्टार्स प्ले हॉल', dressCode: 'रंग-बिरंगे परिधान' }],
            photos: [], video: null, music: null, closingLine: 'सस्नेह, मम्मी और पापा', hashtag: '#KabirTurns5',
          }
        : {
            occasion: 'birthday', template: tpl.id, language: 'en',
            names: ['Kabir'], age: 5,
            hostLine: 'Join us for cake, games, and lots of fun!',
            dateTime: '2027-01-17T16:00:00+05:30',
            venue: { name: 'Little Stars Play Hall', address: 'Indiranagar, Bengaluru, Karnataka 560038', mapQuery: 'Indiranagar Bengaluru' },
            events: [{ name: 'Birthday Party', when: 'Sun, 17 Jan, 4:00 PM', where: 'Little Stars Play Hall', dressCode: 'Bright & playful colours' }],
            photos: [], video: null, music: null, closingLine: 'With love, Mom and Dad', hashtag: '#KabirTurns5',
          };
    case 'anniversary':
      return isHi
        ? {
            occasion: 'anniversary', template: tpl.id, language: 'hi',
            names: ['रमेश', 'सुलोचना'],
            hostLine: '25 वर्ष के सुखद साथ का उत्सव मनाने के लिए सादर आमंत्रित करते हैं',
            dateTime: '2027-03-06T19:30:00+05:30',
            venue: { name: 'द ऑर्किड बैंक्वेट', address: 'जयनगर, बेंगलुरु, कर्नाटक 560011', mapQuery: 'Jayanagar Bengaluru' },
            events: [{ name: 'रजत जयंती रात्रिभोज', when: 'शनिवार, 6 मार्च, शाम 7:30 बजे', where: 'द ऑर्किड बैंक्वेट', dressCode: 'पारंपरिक या औपचारिक' }],
            photos: [], video: null, music: null, closingLine: 'सस्नेह, अदिति और अर्जुन', hashtag: '#25YearsTogether',
          }
        : {
            occasion: 'anniversary', template: tpl.id, language: 'en',
            names: ['Ramesh', 'Sulochana'],
            hostLine: 'invite you to celebrate 25 wonderful years of togetherness',
            dateTime: '2027-03-06T19:30:00+05:30',
            venue: { name: 'The Orchid Banquet', address: 'Jayanagar, Bengaluru, Karnataka 560011', mapQuery: 'Jayanagar Bengaluru' },
            events: [{ name: 'Silver Jubilee Dinner', when: 'Sat, 6 Mar, 7:30 PM', where: 'The Orchid Banquet', dressCode: 'Festive formal' }],
            photos: [], video: null, music: null, closingLine: 'With love, Aditi and Arjun', hashtag: '#25YearsTogether',
          };
    case 'housewarming':
      return isHi
        ? {
            occasion: 'housewarming', template: tpl.id, language: 'hi',
            names: ['शर्मा परिवार'],
            hostLine: 'हमारे नए घर के गृह प्रवेश एवं पूजन समारोह में सपरिवार सादर आमंत्रित हैं',
            dateTime: '2027-04-18T10:30:00+05:30',
            venue: { name: 'विला 14, पाम मीडोज़', address: 'व्हाइटफील्ड, बेंगलुरु, कर्नाटक 560066', mapQuery: 'Palm Meadows Whitefield Bengaluru' },
            events: [
              { name: 'गृह प्रवेश पूजन', when: 'रविवार, 18 अप्रैल, सुबह 10:30 बजे', where: 'विला 14, पाम मीडोज़', dressCode: 'पारंपरिक परिधान' },
              { name: 'सुरुचि भोज', when: 'रविवार, 18 अप्रैल, दोपहर 1:00 बजे', where: 'विला 14 लॉन', dressCode: 'उत्सव परिधान' },
            ],
            photos: [], video: null, music: null, closingLine: 'सस्नेह, राजेश, सुनीता एवं परिवार', hashtag: '#SharmaNewHome',
          }
        : {
            occasion: 'housewarming', template: tpl.id, language: 'en',
            names: ['The Sharma Family'],
            hostLine: 'joyfully invites you to the Griha Pravesh & Home Inauguration of our new residence',
            dateTime: '2027-04-18T10:30:00+05:30',
            venue: { name: 'Villa 14, Palm Meadows', address: 'Whitefield, Bengaluru, Karnataka 560066', mapQuery: 'Palm Meadows Whitefield Bengaluru' },
            events: [
              { name: 'Griha Pravesh Pooja', when: 'Sun, 18 Apr, 10:30 AM', where: 'Villa 14, Palm Meadows', dressCode: 'Traditional festive' },
              { name: 'Celebration Lunch', when: 'Sun, 18 Apr, 1:00 PM', where: 'Courtyard Lawn, Villa 14', dressCode: 'Comfortable ethnic' },
            ],
            photos: [], video: null, music: null, closingLine: 'With warmth and gratitude, Rajesh, Sunita & family', hashtag: '#SharmaNewHome',
          };
    case 'engagement':
      return isHi
        ? {
            occasion: 'engagement', template: tpl.id, language: 'hi',
            names: ['आर्यन', 'मेहक'],
            hostLine: 'आपको अपने सगाई एवं रिंग सेरेमनी उत्सव में सादर आमंत्रित करते हैं',
            dateTime: '2027-01-30T19:00:00+05:30',
            venue: { name: 'द ताज वेस्ट एंड', address: 'रेस कोर्स रोड, बेंगलुरु, कर्नाटक 560001', mapQuery: 'Taj West End Bengaluru' },
            events: [{ name: 'सगाई एवं रात्रिभोज', when: 'शनिवार, 30 जनवरी, शाम 7:00 बजे', where: 'ग्रैंड बॉलरूम, ताज वेस्ट एंड', dressCode: 'इंडो-वेस्टर्न' }],
            photos: [], video: null, music: null, closingLine: 'सस्नेह, मल्होत्रा एवं कपूर परिवार', hashtag: '#AryanAndMehek',
          }
        : {
            occasion: 'engagement', template: tpl.id, language: 'en',
            names: ['Aryan', 'Mehek'],
            hostLine: 'invite you to celebrate their Engagement & Ring Ceremony',
            dateTime: '2027-01-30T19:00:00+05:30',
            venue: { name: 'The Taj West End', address: 'Race Course Road, Bengaluru, Karnataka 560001', mapQuery: 'Taj West End Bengaluru' },
            events: [{ name: 'Ring Ceremony & Dinner', when: 'Sat, 30 Jan, 7:00 PM', where: 'Grand Ballroom, Taj West End', dressCode: 'Cocktail & Indo-western' }],
            photos: [], video: null, music: null, closingLine: 'With love, the Malhotra and Kapoor families', hashtag: '#AryanAndMehek',
          };
    case 'celebration':
      return isHi
        ? {
            occasion: 'celebration', template: tpl.id, language: 'hi',
            names: ['बेबी रेयांश'],
            hostLine: 'नामकरण संस्कार एवं पारिवारिक उत्सव में पधारें',
            dateTime: '2027-06-12T11:00:00+05:30',
            venue: { name: 'लोटस कोर्टयार्ड हॉल', address: 'कोरमंगला, बेंगलुरु, कर्नाटक 560034', mapQuery: 'Koramangala Bengaluru' },
            events: [{ name: 'नामकरण समारोह एवं भोज', when: 'शनिवार, 12 जून, सुबह 11:00 बजे', where: 'लोटस कोर्टयार्ड हॉल', dressCode: 'पारंपरिक परिधान' }],
            photos: [], video: null, music: null, closingLine: 'सस्नेह, नेहा एवं रोहित', hashtag: '#WelcomeReyansh',
          }
        : {
            occasion: 'celebration', template: tpl.id, language: 'en',
            names: ['Baby Reyansh'],
            hostLine: 'Join us for the Naming Ceremony & family celebration',
            dateTime: '2027-06-12T11:00:00+05:30',
            venue: { name: 'Lotus Courtyard Hall', address: 'Koramangala, Bengaluru, Karnataka 560034', mapQuery: 'Koramangala Bengaluru' },
            events: [{ name: 'Naming Ceremony & Lunch', when: 'Sat, 12 Jun, 11:00 AM', where: 'Lotus Courtyard Hall', dressCode: 'Bright festive attire' }],
            photos: [], video: null, music: null, closingLine: 'With blessings and joy, Neha & Rohit', hashtag: '#WelcomeReyansh',
          };
    default:
      return isHi
        ? {
            occasion: 'wedding', template: tpl.id, language: 'hi',
            names: ['आरव', 'दीया'],
            parents: ['श्री राजेश शर्मा एवं श्रीमती सुनीता शर्मा', 'श्री विक्रम मेहता एवं श्रीमती कविता मेहता'],
            dateTime: '2027-02-12T20:30:00+05:30',
            venue: { name: 'राज विलास पैलेस', address: 'आमेर रोड, जयपुर, राजस्थान 302002', mapQuery: 'Raj Vilas Palace Jaipur' },
            events: [
              { name: 'हल्दी', when: 'बुधवार, 10 फ़रवरी, सुबह 10:00 बजे', where: 'द लॉन्स, राज विलास पैलेस', dressCode: 'पीला और सफ़ेद' },
              { name: 'मेहंदी', when: 'गुरुवार, 11 फ़रवरी, सुबह 11:00 बजे', where: 'कोर्टयार्ड, राज विलास पैलेस', dressCode: 'हरा रंग' },
              { name: 'संगीत', when: 'गुरुवार, 11 फ़रवरी, शाम 7:30 बजे', where: 'ग्रैंड बॉलरूम, राज विलास पैलेस', dressCode: 'इंडो-वेस्टर्न' },
              { name: 'शुभ विवाह', when: 'शुक्रवार, 12 फ़रवरी, रात 8:30 बजे', where: 'मंडप लॉन, राज विलास पैलेस', dressCode: 'पारंपरिक परिधान' },
            ],
            photos: [], video: null, music: null, closingLine: 'सस्नेह, शर्मा एवं मेहता परिवार', hashtag: '#AaravWedsDiya',
          }
        : {
            occasion: 'wedding', template: tpl.id, language: 'en',
            names: ['Aarav', 'Diya'],
            parents: ['Mr. Rajesh Sharma & Mrs. Sunita Sharma', 'Mr. Vikram Mehta & Mrs. Kavita Mehta'],
            dateTime: '2027-02-12T20:30:00+05:30',
            venue: { name: 'Raj Vilas Palace', address: 'Amer Road, Jaipur, Rajasthan 302002', mapQuery: 'Raj Vilas Palace Jaipur' },
            events: [
              { name: 'Haldi', when: 'Wed, 10 Feb, 10:00 AM', where: 'The Lawns, Raj Vilas Palace', dressCode: 'Yellow & Ivory' },
              { name: 'Mehendi', when: 'Thu, 11 Feb, 11:00 AM', where: 'The Courtyard, Raj Vilas Palace', dressCode: 'Emerald & Lime' },
              { name: 'Sangeet', when: 'Thu, 11 Feb, 7:30 PM', where: 'Grand Ballroom, Raj Vilas Palace', dressCode: 'Indo-western shimmer' },
              { name: 'The Wedding', when: 'Fri, 12 Feb, 8:30 PM', where: 'Mandap Lawn, Raj Vilas Palace', dressCode: 'Traditional royal' },
            ],
            photos: [], video: null, music: null, closingLine: 'With love, the Sharma and Mehta families', hashtag: '#AaravWedsDiya',
          };
  }
}
