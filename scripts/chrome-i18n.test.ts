/**
 * The header, the mega-menu and the footer are on every page, so a language is
 * only translated when they are too. `t` falls back to English for a key a
 * locale lacks, silently; this is what refuses that for the shared chrome
 * (`nav`, `navbar`, `footer`, and the `common` labels), in all 15 locales.
 * `one-i18n.browser.test.ts` reads the rendered header and footer too.
 */
import { describe, expect, test } from 'bun:test';
import { SUPPORTED_LOCALES, type Locale } from '../src/lib/i18n/types';
import { dictionary, flatten, placeholders } from './i18n-test-helpers';

const SECTIONS = ['nav', 'navbar', 'footer', 'common'] as const;

/**
 * Values that are the same as English in a language and correct there: names
 * of services and standards, or words the language shares. A key not listed
 * here, or a language not listed for it, must differ from the English text.
 */
const SAME_AS_ENGLISH: Readonly<Record<string, readonly Locale[]>> = {
  'footer.socialLinkedIn': SUPPORTED_LOCALES,
  'footer.socialX': SUPPORTED_LOCALES,
  'footer.socialMention': SUPPORTED_LOCALES,
  'footer.llms': ['es', 'ca', 'de', 'pt', 'bn', 'hi', 'id', 'ru'],
  'footer.columns.apps': ['es', 'ca', 'de', 'fr', 'pt'],
  'footer.columns.community': ['de', 'it'],
  'footer.columns.ai': ['ja', 'ko', 'zh', 'id'],
  'footer.columns.platform': ['id'],
  'footer.legal': ['es', 'ca', 'pt'],
  'common.error': ['es', 'ca'],
  'common.beta': ['es', 'ca', 'de', 'it', 'pt', 'zh', 'id'],
  'common.no': ['es', 'ca', 'it'],
  'common.system': ['de'],
  'navbar.newsroom': ['de'],
  'navbar.platform': ['id'],
  'navbar.technologies': ['fr'],
  'nav.newsroom': ['de'],
  'nav.support': ['de'],
  'nav.academy': ['de', 'fr', 'it', 'ko'],
  'nav.academyAlt': ['de', 'fr', 'it', 'pt', 'ko', 'id'],
  'nav.status': ['de', 'pt', 'id'],
  'nav.enterprise': ['de', 'it', 'id'],
  'nav.tools': ['de'],
  'nav.sitemap': ['de'],
  'nav.plans': ['ca'],
  'nav.models': ['ca'],
  'nav.documentation': ['fr'],
  'nav.infrastructure': ['fr'],
  'nav.finance': ['fr'],
  'nav.commerce': ['fr'],
  'nav.marketplace': ['fr', 'it', 'pt', 'id'],
  'nav.manifesto': ['it', 'pt', 'id'],
  'nav.changelog': ['it'],
  'nav.ai': ['ja', 'ko', 'zh', 'id'],
  'nav.platform': ['id'],
};

const en = flatten(await dictionary('en'));
const chrome = new Map(
  [...en].filter(([key]) => SECTIONS.some((section) => key.startsWith(`${section}.`))),
);

describe('the shared header, menu and footer dictionaries', () => {
  test('English declares them', () => {
    expect(chrome.size).toBeGreaterThan(150);
    expect(chrome.has('footer.socialLabel')).toBe(true);
  });

  for (const locale of SUPPORTED_LOCALES.filter((code) => code !== 'en')) {
    test(`${locale} has every string, translated, with the same placeholders`, async () => {
      const own = flatten(await dictionary(locale));
      const missing: string[] = [];
      const english: string[] = [];
      const broken: string[] = [];
      for (const [key, source] of chrome) {
        const text = own.get(key);
        if (text === undefined || text.trim() === '') {
          missing.push(key);
          continue;
        }
        if (text === source && !(SAME_AS_ENGLISH[key] ?? []).includes(locale)) english.push(key);
        if (placeholders(text).join() !== placeholders(source).join()) broken.push(key);
      }
      expect({ missing, english, broken }).toEqual({ missing: [], english: [], broken: [] });
    });
  }
});
