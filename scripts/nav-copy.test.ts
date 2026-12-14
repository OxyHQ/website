import { expect, test } from 'bun:test';
import { NAV_COPY, navTextFrom } from '../src/data/navCopy';
import ca from '../src/lib/i18n/locales/ca';
import en from '../src/lib/i18n/locales/en';
import es from '../src/lib/i18n/locales/es';

// Names and words that read the same in English, Spanish and Catalan.
const SAME_IN_ALL = new Set(['ai', 'company', 'platform', 'plans', 'models', 'infrastructure']);

test('every navigation string maps to a key the English dictionary has', () => {
  for (const [english, key] of Object.entries(NAV_COPY)) {
    expect(Object.hasOwn(en.nav, key)).toBe(true);
    expect(navTextFrom(en.nav, english).length).toBeGreaterThan(0);
  }
  const keys = new Set(Object.values(NAV_COPY));
  expect(Object.keys(en.nav).sort()).toEqual([...keys].sort());
});

test('Spanish and Catalan carry the whole block, translated', () => {
  for (const dictionary of [es, ca]) {
    expect(Object.keys(dictionary.nav).sort()).toEqual(Object.keys(en.nav).sort());
    const untranslated = Object.entries(dictionary.nav)
      .filter(
        ([key, value]) =>
          value === (en.nav as Record<string, string>)[key] && !SAME_IN_ALL.has(key),
      )
      .map(([key]) => key);
    expect(untranslated).toEqual([]);
  }
});

test('the translations promise nothing about ads and never say open source', () => {
  // The English entry for the CMS's own tagline is the string it must match.
  for (const dictionary of [es, ca]) {
    for (const value of Object.values(dictionary.nav)) {
      expect(value).not.toMatch(/open[- ]source|ad-free|no ads|sin anuncios|sense anuncis/i);
    }
  }
  expect(es.nav.tagCodeEditor).toBe('Editor de código');
  expect(ca.nav.tagCodeEditor).toBe('Editor de codi');
});
