/**
 * Centralized Global Country & Language Registry for Vikiora Invites.
 * - Uses ISO 3166-1 alpha-2 country codes and BCP 47 language tags.
 * - Keeps language metadata separate from country metadata.
 * - English ('en') is always available as the global default language.
 * - Extensible: add any country or language entry here without touching core app logic.
 */

export type TextDirection = 'ltr' | 'rtl';

export type LanguageMeta = {
  /** BCP 47 tag, e.g. 'en', 'hi', 'kn', 'ar', 'pt-BR', 'zh-Hans' */
  code: string;
  /** Base ISO 639-1 code */
  baseCode: string;
  /** English display name */
  name: string;
  /** Native script display name */
  nativeName: string;
  /** Text direction */
  dir: TextDirection;
  /** Script-appropriate CSS font stack */
  fontFamily: string;
  /** Optional Google Fonts CSS2 URL for non-Latin scripts */
  googleFontsUrl?: string;
};

export type CountryMeta = {
  /** ISO 3166-1 alpha-2 uppercase code */
  code: string;
  /** English country name */
  name: string;
  /** Unicode flag emoji */
  flag: string;
  /** Default IANA timezone for date/time formatting */
  timeZone: string;
  /** Ordered BCP 47 language tags available for this country ('en' always first) */
  languages: string[];
};

export type TemplateLocaleContract = {
  country: string;
  countryName: string;
  language: string;
  languageName: string;
  nativeLanguageName: string;
  locale: string;
  dir: TextDirection;
  fontFamily: string;
  googleFontsUrl: string | null;
  timeZone: string;
};

/** Converts an ISO 3166-1 alpha-2 code (e.g. 'IN') to its Unicode flag emoji. */
export function countryCodeToFlag(code: string): string {
  const cc = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) return '🌐';
  return String.fromCodePoint(0x1f1e6 + (cc.charCodeAt(0) - 65), 0x1f1e6 + (cc.charCodeAt(1) - 65));
}

export const DEFAULT_COUNTRY = 'US';
export const DEFAULT_LANGUAGE = 'en';

export const LANGUAGES: Record<string, LanguageMeta> = {
  en: {
    code: 'en',
    baseCode: 'en',
    name: 'English',
    nativeName: 'English',
    dir: 'ltr',
    fontFamily: "'Jost', 'Poppins', system-ui, sans-serif",
  },
  'en-US': {
    code: 'en-US',
    baseCode: 'en',
    name: 'English (US)',
    nativeName: 'English (US)',
    dir: 'ltr',
    fontFamily: "'Jost', 'Poppins', system-ui, sans-serif",
  },
  'en-GB': {
    code: 'en-GB',
    baseCode: 'en',
    name: 'English (UK)',
    nativeName: 'English (UK)',
    dir: 'ltr',
    fontFamily: "'Jost', 'Poppins', system-ui, sans-serif",
  },
  hi: {
    code: 'hi',
    baseCode: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    dir: 'ltr',
    fontFamily: "'Noto Sans Devanagari', 'Jost', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700&display=swap',
  },
  kn: {
    code: 'kn',
    baseCode: 'kn',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    dir: 'ltr',
    fontFamily: "'Noto Sans Kannada', 'Jost', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Kannada:wght@400;500;600;700&display=swap',
  },
  te: {
    code: 'te',
    baseCode: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    dir: 'ltr',
    fontFamily: "'Noto Sans Telugu', 'Jost', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Telugu:wght@400;500;600;700&display=swap',
  },
  ta: {
    code: 'ta',
    baseCode: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    dir: 'ltr',
    fontFamily: "'Noto Sans Tamil', 'Jost', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Tamil:wght@400;500;600;700&display=swap',
  },
  ml: {
    code: 'ml',
    baseCode: 'ml',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    dir: 'ltr',
    fontFamily: "'Noto Sans Malayalam', 'Jost', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Malayalam:wght@400;500;600;700&display=swap',
  },
  mr: {
    code: 'mr',
    baseCode: 'mr',
    name: 'Marathi',
    nativeName: 'मराठी',
    dir: 'ltr',
    fontFamily: "'Noto Sans Devanagari', 'Jost', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700&display=swap',
  },
  gu: {
    code: 'gu',
    baseCode: 'gu',
    name: 'Gujarati',
    nativeName: 'ગુજરાતી',
    dir: 'ltr',
    fontFamily: "'Noto Sans Gujarati', 'Jost', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@400;500;600;700&display=swap',
  },
  bn: {
    code: 'bn',
    baseCode: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    dir: 'ltr',
    fontFamily: "'Noto Sans Bengali', 'Jost', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600;700&display=swap',
  },
  pa: {
    code: 'pa',
    baseCode: 'pa',
    name: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    dir: 'ltr',
    fontFamily: "'Noto Sans Gurmukhi', 'Jost', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Gurmukhi:wght@400;500;600;700&display=swap',
  },
  ur: {
    code: 'ur',
    baseCode: 'ur',
    name: 'Urdu',
    nativeName: 'اردو',
    dir: 'rtl',
    fontFamily: "'Noto Nastaliq Urdu', 'Noto Sans Arabic', serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@400;600;700&family=Noto+Sans+Arabic:wght@400;600&display=swap',
  },
  ar: {
    code: 'ar',
    baseCode: 'ar',
    name: 'Arabic',
    nativeName: 'العربية',
    dir: 'rtl',
    fontFamily: "'Noto Sans Arabic', 'Amiri', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;500;600;700&display=swap',
  },
  es: {
    code: 'es',
    baseCode: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    dir: 'ltr',
    fontFamily: "'Jost', 'Poppins', system-ui, sans-serif",
  },
  fr: {
    code: 'fr',
    baseCode: 'fr',
    name: 'French',
    nativeName: 'Français',
    dir: 'ltr',
    fontFamily: "'Jost', 'Poppins', system-ui, sans-serif",
  },
  de: {
    code: 'de',
    baseCode: 'de',
    name: 'German',
    nativeName: 'Deutsch',
    dir: 'ltr',
    fontFamily: "'Jost', 'Poppins', system-ui, sans-serif",
  },
  tr: {
    code: 'tr',
    baseCode: 'tr',
    name: 'Turkish',
    nativeName: 'Türkçe',
    dir: 'ltr',
    fontFamily: "'Jost', 'Poppins', system-ui, sans-serif",
  },
  'pt-BR': {
    code: 'pt-BR',
    baseCode: 'pt',
    name: 'Portuguese (Brazil)',
    nativeName: 'Português (Brasil)',
    dir: 'ltr',
    fontFamily: "'Jost', 'Poppins', system-ui, sans-serif",
  },
  pt: {
    code: 'pt',
    baseCode: 'pt',
    name: 'Portuguese',
    nativeName: 'Português',
    dir: 'ltr',
    fontFamily: "'Jost', 'Poppins', system-ui, sans-serif",
  },
  'zh-Hans': {
    code: 'zh-Hans',
    baseCode: 'zh',
    name: 'Chinese (Simplified)',
    nativeName: '中文 (简体)',
    dir: 'ltr',
    fontFamily: "'Noto Sans SC', 'Jost', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;600;700&display=swap',
  },
  'zh-Hant': {
    code: 'zh-Hant',
    baseCode: 'zh',
    name: 'Chinese (Traditional)',
    nativeName: '中文 (繁體)',
    dir: 'ltr',
    fontFamily: "'Noto Sans TC', 'Jost', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;600;700&display=swap',
  },
  ja: {
    code: 'ja',
    baseCode: 'ja',
    name: 'Japanese',
    nativeName: '日本語',
    dir: 'ltr',
    fontFamily: "'Noto Sans JP', 'Jost', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;600;700&display=swap',
  },
  ko: {
    code: 'ko',
    baseCode: 'ko',
    name: 'Korean',
    nativeName: '한국어',
    dir: 'ltr',
    fontFamily: "'Noto Sans KR', 'Jost', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600;700&display=swap',
  },
  it: {
    code: 'it',
    baseCode: 'it',
    name: 'Italian',
    nativeName: 'Italiano',
    dir: 'ltr',
    fontFamily: "'Jost', 'Poppins', system-ui, sans-serif",
  },
  nl: {
    code: 'nl',
    baseCode: 'nl',
    name: 'Dutch',
    nativeName: 'Nederlands',
    dir: 'ltr',
    fontFamily: "'Jost', 'Poppins', system-ui, sans-serif",
  },
  ru: {
    code: 'ru',
    baseCode: 'ru',
    name: 'Russian',
    nativeName: 'Русский',
    dir: 'ltr',
    fontFamily: "'Noto Sans', 'Jost', sans-serif",
  },
  pl: {
    code: 'pl',
    baseCode: 'pl',
    name: 'Polish',
    nativeName: 'Polski',
    dir: 'ltr',
    fontFamily: "'Jost', 'Poppins', system-ui, sans-serif",
  },
  sv: {
    code: 'sv',
    baseCode: 'sv',
    name: 'Swedish',
    nativeName: 'Svenska',
    dir: 'ltr',
    fontFamily: "'Jost', 'Poppins', system-ui, sans-serif",
  },
  id: {
    code: 'id',
    baseCode: 'id',
    name: 'Indonesian',
    nativeName: 'Bahasa Indonesia',
    dir: 'ltr',
    fontFamily: "'Jost', 'Poppins', system-ui, sans-serif",
  },
  ms: {
    code: 'ms',
    baseCode: 'ms',
    name: 'Malay',
    nativeName: 'Bahasa Melayu',
    dir: 'ltr',
    fontFamily: "'Jost', 'Poppins', system-ui, sans-serif",
  },
  th: {
    code: 'th',
    baseCode: 'th',
    name: 'Thai',
    nativeName: 'ไทย',
    dir: 'ltr',
    fontFamily: "'Noto Sans Thai', 'Jost', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700&display=swap',
  },
  vi: {
    code: 'vi',
    baseCode: 'vi',
    name: 'Vietnamese',
    nativeName: 'Tiếng Việt',
    dir: 'ltr',
    fontFamily: "'Jost', 'Poppins', system-ui, sans-serif",
  },
  fil: {
    code: 'fil',
    baseCode: 'fil',
    name: 'Filipino',
    nativeName: 'Filipino',
    dir: 'ltr',
    fontFamily: "'Jost', 'Poppins', system-ui, sans-serif",
  },
  ne: {
    code: 'ne',
    baseCode: 'ne',
    name: 'Nepali',
    nativeName: 'नेपाली',
    dir: 'ltr',
    fontFamily: "'Noto Sans Devanagari', 'Jost', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700&display=swap',
  },
  si: {
    code: 'si',
    baseCode: 'si',
    name: 'Sinhala',
    nativeName: 'සිංහල',
    dir: 'ltr',
    fontFamily: "'Noto Sans Sinhala', 'Jost', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Sinhala:wght@400;500;600;700&display=swap',
  },
  fa: {
    code: 'fa',
    baseCode: 'fa',
    name: 'Persian',
    nativeName: 'فارسی',
    dir: 'rtl',
    fontFamily: "'Noto Sans Arabic', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;500;600;700&display=swap',
  },
  he: {
    code: 'he',
    baseCode: 'he',
    name: 'Hebrew',
    nativeName: 'עברית',
    dir: 'rtl',
    fontFamily: "'Noto Sans Hebrew', sans-serif",
    googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Hebrew:wght@400;500;600;700&display=swap',
  },
};

type RawCountry = [code: string, name: string, timeZone: string, languages: string[]];

const RAW_COUNTRIES: RawCountry[] = [
  ['IN', 'India', 'Asia/Kolkata', ['en', 'hi', 'kn', 'te', 'ta', 'ml', 'mr', 'gu', 'bn', 'pa', 'ur']],
  ['US', 'United States', 'America/New_York', ['en', 'es', 'zh-Hans', 'fr', 'ar', 'pt-BR', 'hi']],
  ['GB', 'United Kingdom', 'Europe/London', ['en', 'en-GB', 'hi', 'pa', 'ur', 'bn', 'pl', 'fr']],
  ['AE', 'United Arab Emirates', 'Asia/Dubai', ['en', 'ar', 'hi', 'ur', 'ml', 'ta', 'fil']],
  ['BD', 'Bangladesh', 'Asia/Dhaka', ['en', 'bn', 'hi', 'ur']],
  ['CA', 'Canada', 'America/Toronto', ['en', 'fr', 'pa', 'zh-Hans', 'hi', 'es', 'ar']],
  ['AU', 'Australia', 'Australia/Sydney', ['en', 'zh-Hans', 'hi', 'pa', 'vi', 'ar', 'it']],
  ['SG', 'Singapore', 'Asia/Singapore', ['en', 'zh-Hans', 'ms', 'ta', 'hi']],
  ['MY', 'Malaysia', 'Asia/Kuala_Lumpur', ['en', 'ms', 'zh-Hans', 'ta']],
  ['FR', 'France', 'Europe/Paris', ['en', 'fr', 'ar', 'es', 'pt', 'it']],
  ['DE', 'Germany', 'Europe/Berlin', ['en', 'de', 'tr', 'ar', 'pl', 'ru']],
  ['JP', 'Japan', 'Asia/Tokyo', ['en', 'ja', 'zh-Hans', 'ko']],
  ['KR', 'South Korea', 'Asia/Seoul', ['en', 'ko', 'zh-Hans', 'ja']],
  ['CN', 'China', 'Asia/Shanghai', ['en', 'zh-Hans']],
  ['TW', 'Taiwan', 'Asia/Taipei', ['en', 'zh-Hant']],
  ['HK', 'Hong Kong', 'Asia/Hong_Kong', ['en', 'zh-Hant', 'zh-Hans']],
  ['PK', 'Pakistan', 'Asia/Karachi', ['en', 'ur', 'pa', 'ar']],
  ['NP', 'Nepal', 'Asia/Kathmandu', ['en', 'ne', 'hi']],
  ['LK', 'Sri Lanka', 'Asia/Colombo', ['en', 'si', 'ta']],
  ['SA', 'Saudi Arabia', 'Asia/Riyadh', ['en', 'ar', 'ur', 'hi', 'ml', 'fil']],
  ['QA', 'Qatar', 'Asia/Qatar', ['en', 'ar', 'hi', 'ur', 'ml', 'ne']],
  ['KW', 'Kuwait', 'Asia/Kuwait', ['en', 'ar', 'hi', 'ur', 'ml']],
  ['OM', 'Oman', 'Asia/Muscat', ['en', 'ar', 'hi', 'ur', 'ml']],
  ['BH', 'Bahrain', 'Asia/Bahrain', ['en', 'ar', 'hi', 'ur', 'ml']],
  ['EG', 'Egypt', 'Africa/Cairo', ['en', 'ar', 'fr']],
  ['MA', 'Morocco', 'Africa/Casablanca', ['en', 'ar', 'fr', 'es']],
  ['TR', 'Turkey', 'Europe/Istanbul', ['en', 'tr', 'ar', 'de']],
  ['IL', 'Israel', 'Asia/Jerusalem', ['en', 'he', 'ar', 'ru']],
  ['IR', 'Iran', 'Asia/Tehran', ['en', 'fa', 'ar']],
  ['ES', 'Spain', 'Europe/Madrid', ['en', 'es', 'fr', 'ar']],
  ['MX', 'Mexico', 'America/Mexico_City', ['en', 'es']],
  ['BR', 'Brazil', 'America/Sao_Paulo', ['en', 'pt-BR', 'es']],
  ['PT', 'Portugal', 'Europe/Lisbon', ['en', 'pt', 'pt-BR', 'es']],
  ['AR', 'Argentina', 'America/Argentina/Buenos_Aires', ['en', 'es', 'it']],
  ['CO', 'Colombia', 'America/Bogota', ['en', 'es']],
  ['CL', 'Chile', 'America/Santiago', ['en', 'es']],
  ['PE', 'Peru', 'America/Lima', ['en', 'es']],
  ['IT', 'Italy', 'Europe/Rome', ['en', 'it', 'fr', 'es', 'ar']],
  ['NL', 'Netherlands', 'Europe/Amsterdam', ['en', 'nl', 'tr', 'ar', 'de']],
  ['BE', 'Belgium', 'Europe/Brussels', ['en', 'nl', 'fr', 'de', 'ar']],
  ['CH', 'Switzerland', 'Europe/Zurich', ['en', 'de', 'fr', 'it']],
  ['AT', 'Austria', 'Europe/Vienna', ['en', 'de', 'tr']],
  ['SE', 'Sweden', 'Europe/Stockholm', ['en', 'sv', 'ar', 'fa']],
  ['NO', 'Norway', 'Europe/Oslo', ['en', 'sv', 'pl', 'ar']],
  ['DK', 'Denmark', 'Europe/Copenhagen', ['en', 'de', 'ar']],
  ['PL', 'Poland', 'Europe/Warsaw', ['en', 'pl', 'de', 'ru']],
  ['IE', 'Ireland', 'Europe/Dublin', ['en', 'en-GB', 'pl', 'fr']],
  ['RU', 'Russia', 'Europe/Moscow', ['en', 'ru']],
  ['ID', 'Indonesia', 'Asia/Jakarta', ['en', 'id', 'ms', 'zh-Hans']],
  ['TH', 'Thailand', 'Asia/Bangkok', ['en', 'th', 'zh-Hans']],
  ['VN', 'Vietnam', 'Asia/Ho_Chi_Minh', ['en', 'vi', 'zh-Hans']],
  ['PH', 'Philippines', 'Asia/Manila', ['en', 'fil', 'es']],
  ['NZ', 'New Zealand', 'Pacific/Auckland', ['en', 'hi', 'zh-Hans', 'pa']],
  ['ZA', 'South Africa', 'Africa/Johannesburg', ['en', 'hi', 'ta', 'gu', 'pt']],
  ['NG', 'Nigeria', 'Africa/Lagos', ['en', 'fr', 'ar']],
  ['KE', 'Kenya', 'Africa/Nairobi', ['en', 'hi', 'gu']],
  ['GH', 'Ghana', 'Africa/Accra', ['en', 'fr']],
  ['GR', 'Greece', 'Europe/Athens', ['en', 'fr', 'de']],
];

export const COUNTRIES: CountryMeta[] = RAW_COUNTRIES.map(([code, name, timeZone, languages]) => ({
  code,
  name,
  flag: countryCodeToFlag(code),
  timeZone,
  languages: languages.includes('en') ? languages : ['en', ...languages],
})).sort((a, b) => a.name.localeCompare(b.name));

export const COUNTRY_MAP: Record<string, CountryMeta> = Object.fromEntries(
  COUNTRIES.map((c) => [c.code, c]),
);

export const ALL_LANGUAGES: LanguageMeta[] = Object.values(LANGUAGES);

export function isValidCountryCode(code: unknown): code is string {
  return typeof code === 'string' && code.toUpperCase() in COUNTRY_MAP;
}

export function normalizeCountryCode(code: unknown): string {
  if (typeof code === 'string') {
    const up = code.trim().toUpperCase();
    if (up in COUNTRY_MAP) return up;
  }
  return DEFAULT_COUNTRY;
}

export function isValidLanguageCode(code: unknown): code is string {
  return typeof code === 'string' && code in LANGUAGES;
}

export function normalizeLanguageCode(code: unknown): string {
  if (typeof code === 'string') {
    const trimmed = code.trim();
    if (trimmed in LANGUAGES) return trimmed;
    const base = trimmed.split('-')[0].toLowerCase();
    if (base in LANGUAGES) return base;
  }
  return DEFAULT_LANGUAGE;
}

export function getCountry(code: string | null | undefined): CountryMeta {
  return COUNTRY_MAP[normalizeCountryCode(code)] ?? COUNTRY_MAP[DEFAULT_COUNTRY];
}

export function getLanguage(code: string | null | undefined): LanguageMeta {
  return LANGUAGES[normalizeLanguageCode(code)] ?? LANGUAGES[DEFAULT_LANGUAGE];
}

/**
 * Returns the languages associated with a country (with English first),
 * plus the remaining global languages so users are never restricted.
 */
export function getLanguagesForCountry(countryCode: string): {
  recommended: LanguageMeta[];
  other: LanguageMeta[];
} {
  const country = getCountry(countryCode);
  const seen = new Set<string>();
  const recommended: LanguageMeta[] = [];

  for (const langCode of country.languages) {
    const meta = LANGUAGES[langCode];
    if (meta && !seen.has(meta.code)) {
      recommended.push(meta);
      seen.add(meta.code);
    }
  }
  if (!seen.has('en')) {
    recommended.unshift(LANGUAGES.en);
    seen.add('en');
  }

  const other = ALL_LANGUAGES.filter((l) => !seen.has(l.code)).sort((a, b) => a.name.localeCompare(b.name));
  return { recommended, other };
}

/** Builds a valid BCP 47 locale tag, e.g. ('kn', 'IN') -> 'kn-IN', ('ar', 'AE') -> 'ar-AE'. */
export function buildLocaleCode(languageCode: string, countryCode: string): string {
  const lang = getLanguage(languageCode);
  const country = getCountry(countryCode);
  // If language tag already includes a region subtag (e.g. en-GB, pt-BR), preserve it
  if (/^[a-z]{2,3}-[A-Z]{2}$/.test(lang.code)) return lang.code;
  return `${lang.code}-${country.code}`;
}

/** Standard locale contract passed to the HTML template compiler, renderer, and AI generators. */
export function buildTemplateLocaleContract(
  countryCode: string | null | undefined,
  languageCode: string | null | undefined,
): TemplateLocaleContract {
  const country = getCountry(countryCode);
  const lang = getLanguage(languageCode);
  return {
    country: country.code,
    countryName: country.name,
    language: lang.code,
    languageName: lang.name,
    nativeLanguageName: lang.nativeName,
    locale: buildLocaleCode(lang.code, country.code),
    dir: lang.dir,
    fontFamily: lang.fontFamily,
    googleFontsUrl: lang.googleFontsUrl ?? null,
    timeZone: country.timeZone,
  };
}

/**
 * Explicit language instruction contract for AI invitation generation (Section 8).
 * Always prioritizes the user's explicit language selection over IP detection,
 * preserves user-provided names/event details, and supports future bilingual mode.
 */
export function buildAiLanguageInstructions(
  contract: TemplateLocaleContract,
  opts?: { secondaryLanguage?: string | null },
): string {
  const lines = [
    `Country: ${contract.countryName} (${contract.country})`,
    `Language: ${contract.languageName} (${contract.nativeLanguageName})`,
    `Locale: ${contract.locale}`,
    `Direction: ${contract.dir.toUpperCase()}`,
    `Default font: ${contract.fontFamily}`,
    `Rules: Generate invitation copy in ${contract.languageName}. Respect ${contract.dir.toUpperCase()} layout and typography. Do NOT translate user-provided personal names, addresses, or venue names. User's explicit language selection always overrides IP location.`,
  ];
  if (opts?.secondaryLanguage && isValidLanguageCode(opts.secondaryLanguage)) {
    const sec = getLanguage(opts.secondaryLanguage);
    lines.push(`Secondary bilingual language: ${sec.name} (${sec.nativeName}, ${sec.dir.toUpperCase()})`);
  }
  return lines.join('\n');
}
