import en, { type Translations } from './locales/en';
import type { Locale } from './types';

const dictionaryImports: Record<Exclude<Locale, 'en'>, () => Promise<{ default: Translations }>> = {
  ar: () => import('./locales/ar'),
  bn: () => import('./locales/bn'),
  ca: () => import('./locales/ca'),
  de: () => import('./locales/de'),
  es: () => import('./locales/es'),
  fr: () => import('./locales/fr'),
  hi: () => import('./locales/hi'),
  id: () => import('./locales/id'),
  it: () => import('./locales/it'),
  ja: () => import('./locales/ja'),
  ko: () => import('./locales/ko'),
  pt: () => import('./locales/pt'),
  ru: () => import('./locales/ru'),
  zh: () => import('./locales/zh'),
};

export const fallbackDictionary: Translations = en;

// Store the resolved dictionary for synchronous reads and the stable pending
// promise for React to suspend on if a navigation needs a new language.
const loaded: Partial<Record<Locale, Translations>> = { en };
const pending: Partial<Record<Locale, Promise<Translations>>> = {};

export function getLoadedDictionary(locale: Locale): Translations | undefined {
  return loaded[locale];
}

export function loadLocaleDictionary(locale: Locale): Promise<Translations> {
  if (locale === 'en') return Promise.resolve(en);
  const cached = loaded[locale];
  if (cached) return Promise.resolve(cached);
  const loading = pending[locale];
  if (loading) return loading;

  const request = dictionaryImports[locale]()
    // A chunk that can't load still leaves the website usable. The entry
    // point's Vite handler already retries once when deployment assets expire.
    .then(
      (module) => module?.default ?? en,
      () => en,
    )
    .then((dictionary) => {
      loaded[locale] = dictionary;
      delete pending[locale];
      return dictionary;
    });
  pending[locale] = request;
  return request;
}
