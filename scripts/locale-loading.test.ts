import { expect, test } from 'bun:test';
import {
  fallbackDictionary,
  getLoadedDictionary,
  loadLocaleDictionary,
} from '../src/lib/i18n/dictionaries';
import { resolveInitialLocale } from '../src/lib/i18n/locale-preference';
import { SUPPORTED_LOCALES, isRtlLocale } from '../src/lib/i18n/types';

test('only English is loaded up front and every supported dictionary resolves once', async () => {
  expect(SUPPORTED_LOCALES).toHaveLength(15);
  expect(getLoadedDictionary('en')).toBe(fallbackDictionary);
  expect(getLoadedDictionary('ar')).toBeUndefined();
  expect(getLoadedDictionary('es')).toBeUndefined();

  const arabic = loadLocaleDictionary('ar');
  expect(loadLocaleDictionary('ar')).toBe(arabic);
  const dictionary = await arabic;
  expect(getLoadedDictionary('ar')).toBe(dictionary);
  expect(isRtlLocale('ar')).toBe(true);
  expect(getLoadedDictionary('es')).toBeUndefined();

  for (const locale of SUPPORTED_LOCALES) {
    const localized = await loadLocaleDictionary(locale);
    expect(getLoadedDictionary(locale)).toBe(localized);
    if (locale !== 'en') {
      expect(localized).not.toBe(fallbackDictionary);
    }
  }
});

test('explicit enabled route wins over the stored and browser language preferences', () => {
  const windowProperty = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const navigatorProperty = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  let stored: string | null = 'es-419';
  const browser = { languages: ['qaa', 'pt-BR'], language: 'fr' };

  try {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { localStorage: { getItem: () => stored } },
    });
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: browser });

    expect(resolveInitialLocale('/ar/settings/')).toBe('ar');
    expect(resolveInitialLocale('/ar/settings/', ['en', 'es'])).toBe('es');
    expect(resolveInitialLocale('/settings/')).toBe('es');
    stored = null;
    expect(resolveInitialLocale('/settings/')).toBe('pt');
    browser.languages = ['qaa'];
    expect(resolveInitialLocale('/settings/')).toBe('fr');
    browser.language = 'qaa';
    expect(resolveInitialLocale('/settings/')).toBe('en');
  } finally {
    if (windowProperty) Object.defineProperty(globalThis, 'window', windowProperty);
    else Reflect.deleteProperty(globalThis, 'window');
    if (navigatorProperty) Object.defineProperty(globalThis, 'navigator', navigatorProperty);
    else Reflect.deleteProperty(globalThis, 'navigator');
  }
});
