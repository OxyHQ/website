import { expect, test } from 'bun:test';
import { faircoinCopy } from '../src/components/faircoin/copy/dictionaries';
import { FAIRCOIN_TRANSLATION_LOCALES, hasFaircoinTranslation } from '../src/lib/faircoin-locales';
import { FAIRCOIN_APP_SEO } from '../src/lib/faircoin-app-seo';
import { localizedSeoCopy } from './localized-seo';
import en from '../src/lib/i18n/locales/en';

const LOCALES = ['en', ...FAIRCOIN_TRANSLATION_LOCALES] as const;
/** The bridge's own `MIN_DEPOSIT_FAIR`; the deposit page states it in whole FAIR. */
const number = /\b10\b/;

/** Every string under `bridge`, with its dotted key. */
function strings(value: unknown, prefix = ''): Array<[string, string]> {
  if (typeof value === 'string') return [[prefix, value]];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    strings(child, prefix ? `${prefix}.${key}` : key),
  );
}

test('the bridge page is written in every FairCoin language', () => {
  for (const locale of FAIRCOIN_TRANSLATION_LOCALES) {
    expect(hasFaircoinTranslation('/bridge/', locale)).toBe(true);
    expect(hasFaircoinTranslation('/faircoin/bridge', locale)).toBe(true);
  }
});

test('the bridge landing carries no deposit-minimum notice in any language', () => {
  // The landing is the story and the reference; a deposit minimum belongs in the
  // deposit step, not here, so neither its copy nor its search tags state one.
  for (const locale of LOCALES) {
    const { bridge, seo } = faircoinCopy(locale);
    expect(Object.keys(bridge).filter((key) => /minimum/i.test(key))).toEqual([]);
    const texts = [...strings(bridge), ['seo.bridgeDescription', seo.bridgeDescription]];
    const mentions = texts.filter(([, text]) => /\b10\s+FAIR\b/.test(text!)).map(([key]) => key);
    expect({ locale, mentions }).toEqual({ locale, mentions: [] });
  }
});

test('the English bridge tags are the ones the page had before the notice', () => {
  expect(FAIRCOIN_APP_SEO.bridge.description).toBe(
    'See how the custodial bridge moves FAIR between FairCoin and Base. Check the latest reserve snapshot, the WFAIR contract and the bridge API.',
  );
});

const SECTIONS = ['bridge', 'deposit'] as const;

test('Spanish and Catalan translate every bridge and deposit string, with no English left over', () => {
  // Words and names that are the same in every language.
  const shared = new Set(['baseScan', 'basePlaceholder']);
  for (const section of SECTIONS) {
    const english = strings(faircoinCopy('en')[section]);
    for (const locale of FAIRCOIN_TRANSLATION_LOCALES) {
      const translated = new Map(strings(faircoinCopy(locale)[section]));
      expect([...translated.keys()].sort()).toEqual(english.map(([key]) => key).sort());
      const untranslated = english
        .filter(
          ([key, text]) => translated.get(key) === text && !shared.has(key.split('.').at(-1)!),
        )
        .map(([key]) => key);
      expect({ section, locale, untranslated }).toEqual({ section, locale, untranslated: [] });
    }
  }
});

test('the deposit page states the minimum deposit in every language, and only there', () => {
  for (const locale of LOCALES) {
    const { deposit, seo } = faircoinCopy(locale);
    expect({ locale, minimum: deposit.minimum }).toEqual({
      locale,
      minimum: expect.stringMatching(number),
    });
    // The minimum is stated, not what happens to FAIR sent below it afterwards.
    expect(deposit.minimum).not.toMatch(/refund|reembols|retorn|devol|return/i);
    // The tags describe the page; the minimum is for the reader at the address.
    expect(seo.depositDescription).not.toMatch(number);
  }
});

test('the deposit page has tags of its own in every language', () => {
  const titles = LOCALES.map(
    (locale) => localizedSeoCopy('/faircoin/bridge/deposit', en, locale)!.title,
  );
  const descriptions = LOCALES.map(
    (locale) => localizedSeoCopy('/faircoin/bridge/deposit', en, locale)!.description,
  );
  expect(new Set(titles).size).toBe(LOCALES.length);
  expect(new Set(descriptions).size).toBe(LOCALES.length);
  for (const locale of FAIRCOIN_TRANSLATION_LOCALES) {
    expect(hasFaircoinTranslation('/bridge/deposit/', locale)).toBe(true);
  }
});

test('the bridge tags are translated for the pages that serve them', () => {
  const titles = LOCALES.map((locale) => localizedSeoCopy('/faircoin/bridge', en, locale)!.title);
  expect(new Set(titles).size).toBe(LOCALES.length);
});
