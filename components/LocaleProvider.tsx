'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  DEFAULT_COUNTRY,
  DEFAULT_LANGUAGE,
  buildTemplateLocaleContract,
  getCountry,
  getLanguage,
  isValidCountryCode,
  isValidLanguageCode,
  type CountryMeta,
  type LanguageMeta,
  type TemplateLocaleContract,
} from '@/lib/locale-registry';
import { tUi, type UiDict } from '@/lib/ui-i18n';

const STORAGE_KEY = 'vikiora-locale-pref';
const GEO_SESSION_KEY = 'vikiora-geo-cache';

type StoredPref = {
  country: string;
  language: string;
  explicit?: boolean;
};

type LocaleContextValue = {
  country: string;
  countryMeta: CountryMeta;
  language: string;
  languageMeta: LanguageMeta;
  contract: TemplateLocaleContract;
  detectedCountry: string | null;
  isDetecting: boolean;
  setCountry: (code: string) => void;
  setLanguage: (code: string) => void;
  t: (key: keyof UiDict, vars?: Record<string, string | number>) => string;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

function loadScriptFont(lang: LanguageMeta) {
  if (typeof document === 'undefined' || !lang.googleFontsUrl) return;
  const id = `vk-font-${lang.code}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = lang.googleFontsUrl;
  document.head.appendChild(link);
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [country, setCountryState] = useState<string>(DEFAULT_COUNTRY);
  const [language, setLanguageState] = useState<string>(DEFAULT_LANGUAGE);
  const [detectedCountry, setDetectedCountry] = useState<string | null>(null);
  const [isDetecting, setIsDetecting] = useState<boolean>(false);

  // 1. Restore saved preference OR run non-blocking IP detection for first-time visitor
  useEffect(() => {
    let hasExplicitPref = false;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredPref>;
        if (parsed.country && isValidCountryCode(parsed.country)) {
          setCountryState(parsed.country.toUpperCase());
          hasExplicitPref = true;
        }
        if (parsed.language && isValidLanguageCode(parsed.language)) {
          setLanguageState(parsed.language);
        }
      }
    } catch {
      /* storage blocked */
    }

    // Check sessionStorage cache for geo so we never make repeated calls in the same session
    try {
      const cachedGeo = sessionStorage.getItem(GEO_SESSION_KEY);
      if (cachedGeo && isValidCountryCode(cachedGeo)) {
        setDetectedCountry(cachedGeo.toUpperCase());
        if (!hasExplicitPref) {
          setCountryState(cachedGeo.toUpperCase());
          setLanguageState(DEFAULT_LANGUAGE);
        }
        return;
      }
    } catch {
      /* ignore */
    }

    // Non-blocking background IP geolocation lookup
    let cancelled = false;
    setIsDetecting(true);
    fetch('/api/geo', { cache: 'force-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { country?: string; detected?: boolean } | null) => {
        if (cancelled || !data?.country || !isValidCountryCode(data.country)) return;
        const cc = data.country.toUpperCase();
        if (data.detected) setDetectedCountry(cc);
        try {
          sessionStorage.setItem(GEO_SESSION_KEY, cc);
        } catch {
          /* ignore */
        }
        // Only apply IP-detected country when the visitor has NOT saved an explicit preference
        if (!hasExplicitPref) {
          setCountryState(cc);
          setLanguageState(DEFAULT_LANGUAGE);
        }
      })
      .catch(() => {
        /* graceful fallback — never block UI */
      })
      .finally(() => {
        if (!cancelled) setIsDetecting(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Sync <html lang="..." dir="ltr|rtl">, script font, and CSS custom property
  useEffect(() => {
    const langMeta = getLanguage(language);
    const contract = buildTemplateLocaleContract(country, language);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = contract.locale;
      document.documentElement.dir = contract.dir;
      document.documentElement.style.setProperty('--vk-script-font', langMeta.fontFamily);
      loadScriptFont(langMeta);
    }
  }, [country, language]);

  const persist = useCallback((nextCountry: string, nextLanguage: string) => {
    try {
      const payload: StoredPref = { country: nextCountry, language: nextLanguage, explicit: true };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      /* ignore */
    }
  }, []);

  /**
   * Country change rule (Section 5):
   * - Update country
   * - Refresh available language options
   * - Keep current language if available in the new country; otherwise reset to English ('en')
   * - Never reload the page
   */
  const setCountry = useCallback(
    (code: string) => {
      if (!isValidCountryCode(code)) return;
      const nextCountry = code.toUpperCase();
      const meta = getCountry(nextCountry);
      const nextLang = meta.languages.includes(language) ? language : DEFAULT_LANGUAGE;
      setCountryState(nextCountry);
      setLanguageState(nextLang);
      persist(nextCountry, nextLang);
    },
    [language, persist],
  );

  /**
   * Language change rule (Section 5):
   * - Update selected language
   * - Preserve selected country
   * - Preserve invitation template & form inputs
   */
  const setLanguage = useCallback(
    (code: string) => {
      if (!isValidLanguageCode(code)) return;
      setLanguageState(code);
      persist(country, code);
    },
    [country, persist],
  );

  const countryMeta = useMemo(() => getCountry(country), [country]);
  const languageMeta = useMemo(() => getLanguage(language), [language]);
  const contract = useMemo(() => buildTemplateLocaleContract(country, language), [country, language]);
  const t = useCallback((key: keyof UiDict, vars?: Record<string, string | number>) => tUi(language, key, vars), [language]);

  const value = useMemo<LocaleContextValue>(
    () => ({
      country,
      countryMeta,
      language,
      languageMeta,
      contract,
      detectedCountry,
      isDetecting,
      setCountry,
      setLanguage,
      t,
    }),
    [country, countryMeta, language, languageMeta, contract, detectedCountry, isDetecting, setCountry, setLanguage, t],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    const countryMeta = getCountry(DEFAULT_COUNTRY);
    const languageMeta = getLanguage(DEFAULT_LANGUAGE);
    const contract = buildTemplateLocaleContract(DEFAULT_COUNTRY, DEFAULT_LANGUAGE);
    return {
      country: DEFAULT_COUNTRY,
      countryMeta,
      language: DEFAULT_LANGUAGE,
      languageMeta,
      contract,
      detectedCountry: null,
      isDetecting: false,
      setCountry: () => {},
      setLanguage: () => {},
      t: (k, v) => tUi(DEFAULT_LANGUAGE, k, v),
    };
  }
  return ctx;
}
