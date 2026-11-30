'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { COUNTRIES, getLanguagesForCountry } from '@/lib/locale-registry';
import { useLocale } from './LocaleProvider';
import SearchableSelect, { type SelectOption } from './SearchableSelect';

export default function HeaderLocaleSwitcher() {
  const { country, countryMeta, language, languageMeta, setCountry, setLanguage, t } = useLocale();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const countryOptions = useMemo<SelectOption[]>(
    () =>
      COUNTRIES.map((c) => ({
        value: c.code,
        label: c.name,
        sublabel: c.code,
        icon: c.flag,
      })),
    [],
  );

  const languageOptions = useMemo<SelectOption[]>(() => {
    const { recommended, other } = getLanguagesForCountry(country);
    const recGroup = t('recommendedForCountry', { country: countryMeta.name });
    const otherGroup = t('allOtherLanguages');
    const toOpt = (l: (typeof recommended)[number], group: string): SelectOption => ({
      value: l.code,
      label: l.nativeName === l.name ? l.name : `${l.nativeName} (${l.name})`,
      sublabel: l.dir === 'rtl' ? `${l.code} · RTL` : l.code,
      group,
    });
    return [
      ...recommended.map((l) => toOpt(l, recGroup)),
      ...other.map((l) => toOpt(l, otherGroup)),
    ];
  }, [country, countryMeta.name, t]);

  return (
    <div className="vk-hdr-locale" ref={wrapRef}>
      <button
        type="button"
        className="vk-hdr-locale-btn"
        aria-expanded={open}
        aria-label={`${countryMeta.name}, ${languageMeta.name}`}
        onClick={() => setOpen((v) => !v)}
        data-testid="header-locale-trigger"
      >
        <span aria-hidden="true">{countryMeta.flag}</span>
        <span className="vk-hdr-locale-lang">{languageMeta.nativeName}</span>
        <span aria-hidden="true" style={{ fontSize: 10, opacity: 0.7 }}>▾</span>
      </button>

      {open && (
        <div className="vk-hdr-locale-pop" role="dialog" aria-label={t('personalizeTitle')}>
          <div className="vk-hdr-locale-pop-title">{t('personalizeTitle')}</div>
          <div className="vk-hdr-locale-stack">
            <SearchableSelect
              label={t('countryLabel')}
              value={country}
              options={countryOptions}
              onChange={setCountry}
              searchPlaceholder={t('countrySearchPlaceholder')}
              emptyText={t('noMatches')}
              compact
            />
            <SearchableSelect
              label={t('languageLabel')}
              value={language}
              options={languageOptions}
              onChange={(lang) => {
                setLanguage(lang);
                setOpen(false);
              }}
              searchPlaceholder={t('languageSearchPlaceholder')}
              emptyText={t('noMatches')}
              compact
            />
          </div>
        </div>
      )}
    </div>
  );
}
