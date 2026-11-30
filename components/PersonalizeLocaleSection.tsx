'use client';
import { useMemo } from 'react';
import { COUNTRIES, getLanguagesForCountry } from '@/lib/locale-registry';
import { useLocale } from './LocaleProvider';
import SearchableSelect, { type SelectOption } from './SearchableSelect';

type Props = {
  /** Compact variant used inside the Create Invitation workflow */
  compact?: boolean;
  /** Optional callback fired when language or country changes inside an editor */
  onLocaleChange?: (next: { country: string; language: string; locale: string }) => void;
};

export default function PersonalizeLocaleSection({ compact = false, onLocaleChange }: Props) {
  const {
    country,
    countryMeta,
    language,
    contract,
    detectedCountry,
    setCountry,
    setLanguage,
    t,
  } = useLocale();

  const countryOptions = useMemo<SelectOption[]>(
    () =>
      COUNTRIES.map((c) => ({
        value: c.code,
        label: c.name,
        sublabel: c.code,
        icon: c.flag,
        keywords: `${c.code} ${c.name} ${c.languages.join(' ')}`,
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
      keywords: `${l.code} ${l.name} ${l.nativeName} ${l.dir}`,
    });
    return [
      ...recommended.map((l) => toOpt(l, recGroup)),
      ...other.map((l) => toOpt(l, otherGroup)),
    ];
  }, [country, countryMeta.name, t]);

  function handleCountryChange(nextCode: string) {
    setCountry(nextCode);
    if (onLocaleChange) {
      const nextLangs = getLanguagesForCountry(nextCode).recommended.map((l) => l.code);
      const nextLang = nextLangs.includes(language) ? language : 'en';
      onLocaleChange({
        country: nextCode,
        language: nextLang,
        locale: `${nextLang}-${nextCode}`,
      });
    }
  }

  function handleLanguageChange(nextLang: string) {
    setLanguage(nextLang);
    if (onLocaleChange) {
      onLocaleChange({
        country,
        language: nextLang,
        locale: `${nextLang}-${country}`,
      });
    }
  }

  return (
    <section
      className={`vk-locale-card ${compact ? 'vk-locale-compact' : ''}`}
      aria-label={t('personalizeTitle')}
      data-locale-section="true"
    >
      <div className="vk-locale-head">
        <div>
          <h2 className="vk-locale-title">{t('personalizeTitle')}</h2>
          <p className="vk-locale-sub">{t('personalizeSubtitle')}</p>
        </div>
        <div className="vk-locale-badges">
          {detectedCountry === country && (
            <span className="pill ok" data-geo-detected="true">
              {countryMeta.flag} {t('detectedBadge', { country: countryMeta.name })}
            </span>
          )}
          <span className="pill" data-active-locale={contract.locale} data-active-dir={contract.dir}>
            {contract.locale} · {contract.dir.toUpperCase()}
          </span>
        </div>
      </div>

      <div className="vk-locale-grid">
        <SearchableSelect
          label={t('countryLabel')}
          value={country}
          options={countryOptions}
          onChange={handleCountryChange}
          searchPlaceholder={t('countrySearchPlaceholder')}
          emptyText={t('noMatches')}
          compact={compact}
          testId="country-selector"
        />
        <SearchableSelect
          label={t('languageLabel')}
          value={language}
          options={languageOptions}
          onChange={handleLanguageChange}
          searchPlaceholder={t('languageSearchPlaceholder')}
          emptyText={t('noMatches')}
          compact={compact}
          testId="language-selector"
        />
      </div>
    </section>
  );
}
