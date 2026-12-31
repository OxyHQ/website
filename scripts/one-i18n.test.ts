/**
 * /one is shown in every language the site supports, so every string it uses
 * must exist in every locale dictionary and read as that language: the plan
 * cards and comparison, the toggles, the FAQ, the price schedule, the
 * accessibility labels and the page metadata. A locale file that spreads
 * `...en` or that leaves a key out falls back to English silently (`t` does it
 * by design, so one missing string never breaks a page), which is how
 * "Monthly allowance" and the whole FAQ reached /es/one/ in English. This test
 * is what refuses that.
 *
 * `scripts/one-i18n.browser.test.ts` checks the same thing in a browser, in
 * every state of the page.
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { isValidElement } from 'react';
import { FAQ_LINKS, getFaqGroups } from '../src/data/pricingFaq';
import { OXY_ONE_FAMILY_MEMBERS } from '../src/data/pricing';
import { SCHEDULE_TABLES, buildPriceSchedule } from '../src/data/priceSchedule';
import { createTranslator } from '../src/lib/i18n/lookup';
import { SUPPORTED_LOCALES, type Locale, type LocaleDict } from '../src/lib/i18n/types';
import { inlineLinkKeys } from '../src/lib/inlineMarkup';

const root = join(import.meta.dir, '..');

/** What /one reads: its own sections, the page metadata and the pricing hub's shared FAQ answers. */
const ONE_SECTIONS = ['one', 'oneFaq', 'oneSchedule'] as const;
const ONE_KEYS = [
  'pricing.seoTitle',
  'pricing.oneSeoTitle',
  'pricing.monthly',
  'pricing.annual',
  'pricing.billedAnnually',
  'pricing.faqHeading',
  'pricingHub.faqVerificationQuestion',
  'pricingHub.faqVerificationAnswer',
  'pricingHub.faqAdsQuestion',
  'pricingHub.faqAdsAnswer',
  'pricingHub.faqAliaPlansQuestion',
  'pricingHub.faqAliaPlansAnswer',
  'legalDocument.englishPrevails',
] as const;

type Dictionary = Record<string, unknown>;

async function dictionary(locale: Locale): Promise<Dictionary> {
  return (await import(`../src/lib/i18n/locales/${locale}`)).default as Dictionary;
}

/** `a.b.0.c` → leaf string, for strings and arrays of strings. */
function flatten(node: unknown, path = ''): Map<string, string> {
  const out = new Map<string, string>();
  if (typeof node === 'string') out.set(path, node);
  else if (Array.isArray(node))
    node.forEach((child, index) => {
      for (const [key, value] of flatten(child, path ? `${path}.${index}` : `${index}`))
        out.set(key, value);
    });
  else if (node && typeof node === 'object')
    for (const [key, child] of Object.entries(node))
      for (const [childKey, value] of flatten(child, path ? `${path}.${key}` : key))
        out.set(childKey, value);
  return out;
}

function oneStrings(dict: Dictionary): Map<string, string> {
  const all = flatten(dict);
  return new Map(
    [...all].filter(
      ([key]) =>
        ONE_SECTIONS.some((section) => key.startsWith(`${section}.`)) ||
        (ONE_KEYS as readonly string[]).includes(key),
    ),
  );
}

const placeholders = (text: string) =>
  [...text.matchAll(/\{[A-Za-z]+\}/g)].map((match) => match[0]).sort();
const boldMarkers = (text: string) => (text.match(/\*\*/g) ?? []).length;

/**
 * Words that are the same in a language and in English because they are names
 * or loanwords there, not because nobody translated them. Only this list may
 * equal the English text, and each entry says where.
 */
const NAMES = new Set(['Oxy One', 'Plus', 'Pro', 'Max', 'Ultra', 'Free', 'Go']);
const SAME_AS_ENGLISH: Readonly<Record<string, readonly Locale[]>> = {
  'one.personal': ['es', 'ca'],
  'one.individual': ['es', 'ca', 'pt'],
  'one.creator': ['de', 'it'],
  'one.business': ['de', 'it'],
  'one.groupCredits': ['de'],
  'oneSchedule.tables.personal.label': ['es', 'ca'],
  'oneSchedule.tables.creator.label': ['de', 'it'],
  'oneSchedule.tables.business.label': ['de', 'it'],
  'oneSchedule.tables.personal.columns.0': ['es', 'de'],
  'oneSchedule.tables.family.columns.0': ['es', 'de'],
  'oneSchedule.tables.creator.columns.0': ['es', 'de'],
  'oneSchedule.tables.business.columns.0': ['es', 'de'],
};

const en = await dictionary('en');
const enStrings = oneStrings(en);
const others = SUPPORTED_LOCALES.filter((locale) => locale !== 'en');

describe('the /one dictionaries', () => {
  test('English declares the strings the page uses', () => {
    expect(enStrings.size).toBeGreaterThan(300);
    for (const key of ONE_KEYS) expect(enStrings.has(key)).toBe(true);
  });

  for (const locale of others) {
    describe(locale, () => {
      test("has every string /one uses, as the locale's own text", async () => {
        const own = flatten(await dictionary(locale));
        const missing = [...enStrings.keys()].filter((key) => !own.has(key));
        expect(missing).toEqual([]);
      });

      test('translates every string: nothing falls back to English', async () => {
        const own = flatten(await dictionary(locale));
        const untranslated = [...enStrings]
          .filter(([key, english]) => {
            if (own.get(key) !== english) return false;
            if (NAMES.has(english)) return false;
            // The table rows are figures and plan names: they may match English where the format does.
            if (/^oneSchedule\.tables\.\w+\.rows\./.test(key)) return false;
            return !(SAME_AS_ENGLISH[key] ?? []).includes(locale);
          })
          .map(([key]) => key);
        expect(untranslated).toEqual([]);
      });

      test('keeps the placeholders, bold lead-ins and link keys of the English text', async () => {
        const own = flatten(await dictionary(locale));
        const broken: string[] = [];
        for (const [key, english] of enStrings) {
          const text = own.get(key);
          if (text === undefined) continue;
          if (placeholders(text).join() !== placeholders(english).join())
            broken.push(`${key}: placeholders`);
          if (boldMarkers(text) !== boldMarkers(english)) broken.push(`${key}: bold`);
          if (inlineLinkKeys(text).join() !== inlineLinkKeys(english).join())
            broken.push(`${key}: links`);
          if (/\{[a-z]+:\d+\}/.test(text)) broken.push(`${key}: unresolved figure`);
          if (text.trim() !== text || text === '') broken.push(`${key}: blank or padded`);
        }
        expect(broken).toEqual([]);
      });
    });
  }

  test('every FAQ link key is one the page knows', () => {
    for (const [key, text] of enStrings)
      for (const link of inlineLinkKeys(text))
        if (key.startsWith('oneFaq.')) expect(Object.keys(FAQ_LINKS)).toContain(link);
  });
});

describe('the /one FAQ in every language', () => {
  for (const locale of SUPPORTED_LOCALES) {
    test(locale, async () => {
      const t = createTranslator(
        (await dictionary(locale)) as unknown as LocaleDict,
        en as unknown as LocaleDict,
      );
      const english = createTranslator(en as unknown as LocaleDict, en as unknown as LocaleDict);
      for (const [audience, mode] of [
        ['personal', 'individual'],
        ['personal', 'family'],
        ['creator', 'individual'],
        ['business', 'individual'],
      ] as const) {
        const groups = getFaqGroups(audience, mode, { t, locale });
        const reference = getFaqGroups(audience, mode, { t: english, locale: 'en' });
        expect(groups.length).toBe(reference.length);
        groups.forEach((group, index) => {
          expect(group.title).toBeTruthy();
          expect(group.items?.length).toBe(reference[index]!.items?.length);
          group.items?.forEach((item, row) => {
            const source = reference[index]!.items![row]!;
            expect(item.question).toBeTruthy();
            if (locale !== 'en') {
              expect(item.question).not.toBe(source.question);
              expect(group.title).not.toBe(
                reference[index]!.title === 'Oxy One' ? '' : reference[index]!.title,
              );
            }
            // An answer is a dictionary string with `[label](key)` links, or plain text.
            const text = isValidElement(item.answer)
              ? (item.answer.props as { text: string }).text
              : (item.answer as string);
            expect(text).toBeTruthy();
            expect(text).not.toMatch(/\{[A-Za-z]+\}/);
            expect(text).not.toMatch(/^[a-z]+(?:\.[A-Za-z]+)+$/);
            if (locale !== 'en') {
              const sourceText = isValidElement(source.answer)
                ? (source.answer.props as { text: string }).text
                : (source.answer as string);
              expect(text).not.toBe(sourceText);
              expect(inlineLinkKeys(text)).toEqual(inlineLinkKeys(sourceText));
            }
          });
        });
      }
    });
  }

  test('the family question states the family size from the catalogue', async () => {
    const t = createTranslator(en as unknown as LocaleDict, en as unknown as LocaleDict);
    const family = getFaqGroups('personal', 'family', { t, locale: 'en' })[0]!;
    const answer = family.items![0]!.answer as { props: { text: string } };
    expect(answer.props.text).toContain(`up to ${OXY_ONE_FAMILY_MEMBERS} people`);
  });
});

describe('the price schedule in every language', () => {
  for (const locale of SUPPORTED_LOCALES) {
    test(`${locale} has every paragraph and every table cell`, async () => {
      const t = createTranslator(
        (await dictionary(locale)) as unknown as LocaleDict,
        en as unknown as LocaleDict,
      );
      const schedule = buildPriceSchedule(t);
      expect(schedule.sections.map((section) => section.title)).toEqual([
        'Mention Plus',
        'Allo Plus',
        'Oxy One',
      ]);
      const tables = schedule.sections
        .flatMap((section) => section.blocks)
        .flatMap((block) => (block.kind === 'table' ? [block.table] : []));
      expect(tables.length).toBe(Object.keys(SCHEDULE_TABLES).length);
      for (const [index, id] of (
        Object.keys(SCHEDULE_TABLES) as (keyof typeof SCHEDULE_TABLES)[]
      ).entries()) {
        const table = tables[index]!;
        expect(table.rows.length).toBe(SCHEDULE_TABLES[id].rows);
        expect(table.columns.length).toBe(SCHEDULE_TABLES[id].columns);
        for (const cell of [table.label, ...table.columns, ...table.rows.flat()]) {
          expect(cell.trim()).toBe(cell);
          expect(cell).not.toBe('');
          expect(cell).not.toMatch(/^oneSchedule\./);
        }
      }
      for (const section of schedule.sections)
        for (const block of section.blocks)
          if (block.kind !== 'table') expect(block.text).not.toMatch(/^oneSchedule\./);
    });
  }
});

describe('the plan-family names of the price schedule', () => {
  /** The audience tabs' words are the plan-family names a visitor sees, so the schedule uses them. */
  const FAMILIES = [
    ['personal', 'one.individual'],
    ['family', 'one.family'],
    ['creator', 'one.creator'],
    ['business', 'one.business'],
  ] as const;

  for (const locale of others) {
    test(`${locale} names its plan families in its own words`, async () => {
      const dict = await dictionary(locale);
      const own = flatten(dict);
      const t = createTranslator(dict as unknown as LocaleDict, en as unknown as LocaleDict);
      const schedule = buildPriceSchedule(t);
      const labels = schedule.sections
        .flatMap((section) => section.blocks)
        .flatMap((block) => (block.kind === 'table' ? [block.table.label] : []));
      for (const [index, [id]] of FAMILIES.entries()) {
        // The paragraph that introduces a table opens with the table's own name.
        expect(own.get(`oneSchedule.one.${id}`)!.startsWith(`**${labels[index]}`)).toBe(true);
      }
      // "Family", "Creator" and "Business" stay English only where the language uses the same word
      // on its tabs; "Mercaria Creator" is a product name.
      const leaked: string[] = [];
      for (const [key, text] of own) {
        if (!key.startsWith('oneSchedule.one.') && !/^oneSchedule\.tables\.\w+\.label$/.test(key))
          continue;
        const prose = text.replaceAll('Mercaria Creator', '');
        for (const [token, tab] of [
          ['Family', 'one.family'],
          ['Creator', 'one.creator'],
          ['Business', 'one.business'],
        ] as const)
          if (!own.get(tab)!.includes(token) && new RegExp(`\\b${token}\\b`).test(prose))
            leaked.push(`${key}: ${token}`);
      }
      expect(leaked).toEqual([]);
    });
  }
});

describe('the /one components', () => {
  test('keep no English sentence in their source', () => {
    const files = [
      ...readdirSync(join(root, 'src/components/pricing')).map((name) =>
        join(root, 'src/components/pricing', name),
      ),
      join(root, 'src/pages/OnePage.tsx'),
      join(root, 'src/data/pricingFaq.tsx'),
      join(root, 'src/data/priceSchedule.ts'),
    ];
    const sources = files.map((file) => [file, readFileSync(file, 'utf8')] as const);
    const offenders: string[] = [];
    for (const [key, english] of enStrings) {
      // A multi-word sentence from the English dictionary, typed into a component.
      if (english.split(/\s+/).length < 3 || /[{}]/.test(english)) continue;
      for (const [file, source] of sources)
        if (
          source.includes(`'${english}'`) ||
          source.includes(`"${english}"`) ||
          source.includes(`>${english}<`)
        )
          offenders.push(`${file.replace(root, '')}: ${key}`);
    }
    expect(offenders).toEqual([]);
  });
});
