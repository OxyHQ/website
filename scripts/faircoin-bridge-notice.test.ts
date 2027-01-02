import { expect, test } from 'bun:test';
import { faircoinCopy } from '../src/components/faircoin/copy/dictionaries';
import { FAIRCOIN_TRANSLATION_LOCALES } from '../src/lib/faircoin-locales';
import { BRIDGE_MIN_DEPOSIT_FAIR } from '../src/lib/faircoin-bridge-terms';
import { hasFaircoinTranslation } from '../src/lib/faircoin-locales';
import { localizedSeoCopy } from './localized-seo';
import en from '../src/lib/i18n/locales/en';

const LOCALES = ['en', ...FAIRCOIN_TRANSLATION_LOCALES] as const;
const number = new RegExp(`\\b${BRIDGE_MIN_DEPOSIT_FAIR}\\b`);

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

test('each language states the minimum deposit in the notice, the tags and nothing else about it', () => {
  for (const locale of LOCALES) {
    const { bridge, seo } = faircoinCopy(locale);
    expect({ locale, title: bridge.minimumTitle }).toEqual({
      locale,
      title: expect.stringMatching(number),
    });
    expect(bridge.minimumBody).toMatch(number);
    expect(seo.bridgeDescription).toMatch(number);
    // The notice states the minimum; what happens to FAIR afterwards is not its claim.
    expect(bridge.minimumBody).not.toMatch(/refund|reembols|retorn|devol|return/i);
  }
});

test('Spanish and Catalan translate every bridge string, with no English left over', () => {
  const english = strings(faircoinCopy('en').bridge);
  // Words and names that are the same in every language.
  const shared = new Set(['baseScan']);
  for (const locale of FAIRCOIN_TRANSLATION_LOCALES) {
    const translated = new Map(strings(faircoinCopy(locale).bridge));
    expect([...translated.keys()].sort()).toEqual(english.map(([key]) => key).sort());
    const untranslated = english
      .filter(([key, text]) => translated.get(key) === text && !shared.has(key.split('.').at(-1)!))
      .map(([key]) => key);
    expect({ locale, untranslated }).toEqual({ locale, untranslated: [] });
  }
});

test('the bridge tags are translated for the pages that serve them', () => {
  const titles = LOCALES.map((locale) => localizedSeoCopy('/faircoin/bridge', en, locale)!.title);
  expect(new Set(titles).size).toBe(LOCALES.length);
});
