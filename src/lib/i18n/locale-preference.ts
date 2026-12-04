import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type Locale } from './types';

export const OXY_LOCALE_STORAGE_KEY = 'oxy:locale';

/** Accept regional browser and CMS settings such as es-419 and pt-BR. */
export function coerceLocale(value: string | null | undefined): Locale | null {
  if (!value) return null;
  const base = value.toLowerCase().split('-')[0];
  return SUPPORTED_LOCALES.find((locale) => locale === base) ?? null;
}

/** URL prefixes use the exact supported route spellings. */
export function localeFromPath(
  pathname: string,
  enabledLocales: readonly Locale[] = SUPPORTED_LOCALES,
): Locale | null {
  const firstSegment = pathname.split('/').find(Boolean);
  return enabledLocales.find((locale) => locale === firstSegment) ?? null;
}

function getBrowserLocale(): Locale | null {
  // A server runtime has a `navigator` too, and its language is the build
  // machine's: only a document has a reader whose language counts.
  if (typeof window === 'undefined') return null;
  const candidates = [...(navigator.languages ?? []), navigator.language];
  for (const candidate of candidates) {
    const coerced = coerceLocale(candidate);
    if (coerced) return coerced;
  }
  return null;
}

function getStoredLocale(): Locale | null {
  if (typeof window === 'undefined') return null;
  try {
    return coerceLocale(window.localStorage.getItem(OXY_LOCALE_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function resolveInitialLocale(pathname: string, enabledLocales?: readonly Locale[]): Locale {
  return (
    localeFromPath(pathname, enabledLocales) ??
    getStoredLocale() ??
    getBrowserLocale() ??
    DEFAULT_LOCALE
  );
}

export function persistLocale(locale: Locale): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OXY_LOCALE_STORAGE_KEY, locale);
  } catch {
    // Storage may be disabled; the explicit preference still lives in React.
  }
}
