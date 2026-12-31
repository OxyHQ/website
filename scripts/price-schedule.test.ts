import { describe, expect, test } from 'bun:test';
import {
  OXY_ONE_BUSINESS_PLANS,
  OXY_ONE_CREATOR_PLANS,
  OXY_ONE_FAMILY_PLANS,
  OXY_ONE_PERSONAL_PLANS,
  onePlanQuote,
  type OnePlan,
} from '../src/data/pricing';
import {
  buildPriceSchedule,
  scheduleLinkHref,
  type PriceSchedule,
  type ScheduleTable,
} from '../src/data/priceSchedule';
import { createTranslator } from '../src/lib/i18n/lookup';
import { SUPPORTED_LOCALES, type Locale, type LocaleDict } from '../src/lib/i18n/types';
import { parseInlineMarkup } from '../src/lib/inlineMarkup';

/** The three languages whose schedule was written by hand, figure by figure, and reviewed as legal text. */
const WRITTEN = ['en', 'es', 'ca'] as const;
type Written = (typeof WRITTEN)[number];
const en = (await import('../src/lib/i18n/locales/en')).default as unknown as LocaleDict;

const schedules = new Map<Locale, PriceSchedule>();
for (const locale of SUPPORTED_LOCALES) {
  const dictionary = (await import(`../src/lib/i18n/locales/${locale}`)).default as LocaleDict;
  schedules.set(locale, buildPriceSchedule(createTranslator(dictionary, en)));
}
const schedule = (locale: Locale) => schedules.get(locale)!;

function tables(locale: Locale): ScheduleTable[] {
  return schedule(locale)
    .sections.flatMap((section) => section.blocks)
    .flatMap((block) => (block.kind === 'table' ? [block.table] : []));
}

/** "US$1,622.40" (en) or "1.622,40 US$" (es, ca) to minor units; "—" is null. */
function cents(value: string, language: Written): number | null {
  if (value === '—') return null;
  const digits = value.replace(/US\$|\s/g, '');
  const normal =
    language === 'en' ? digits.replaceAll(',', '') : digits.replaceAll('.', '').replace(',', '.');
  return Math.round(Number(normal) * 100);
}

/** "10,000" (en) or "10.000" (es, ca) to a number; "—" is null. */
function count(value: string, language: Written): number | null {
  return value === '—' ? null : Number(value.replaceAll(language === 'en' ? ',' : '.', ''));
}

function gigabytes(value: string): number {
  const [amount, unit] = value.split(' ');
  return Number(amount) * (unit === 'TB' ? 1000 : 1);
}

function named(plans: Record<string, Omit<OnePlan, 'name'>>): Record<string, OnePlan> {
  return Object.fromEntries(Object.entries(plans).map(([name, plan]) => [name, { name, ...plan }]));
}

/**
 * Every figure of the schedule as a visitor in `locale` reads it: the currency
 * placed and spaced the locale's way (always as US$, so no other dollar can be
 * meant), the digits, separators and percent sign of its number format.
 */
function figures(locale: Locale) {
  const number = (n: number, options: Intl.NumberFormatOptions = {}) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 2, ...options }).format(n);
  const usd = (minor: number) => {
    const text = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: minor % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(minor / 100);
    return /US/.test(text) ? text : text.replaceAll('$', 'US$');
  };
  const gb = (value: number) =>
    `${number(value >= 1000 ? value / 1000 : value)} ${value >= 1000 ? 'TB' : 'GB'}`;
  const percent = (n: number) =>
    new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(n / 100);
  const integer = (n: number) => number(n, { maximumFractionDigits: 0 });
  return { usd, gb, percent, integer };
}

/** The rows a table must have for `locale`, from the catalogue alone. */
function expectedRows(locale: Locale) {
  const f = figures(locale);
  const consumer = (plans: Record<string, Omit<OnePlan, 'name'>>) =>
    Object.entries(named(plans)).map(([name, plan]) => {
      const free = plan.monthlyPrice === 0;
      return [
        name,
        f.usd(plan.monthlyPrice),
        free ? '—' : f.usd(onePlanQuote(plan, 'annual', undefined).totalAnnual!),
        f.gb(plan.storageGB),
        free ? '—' : f.integer(plan.monthlyCredits),
        f.percent(plan.creditDiscount),
      ];
    });
  return [
    consumer(OXY_ONE_PERSONAL_PLANS),
    consumer(OXY_ONE_FAMILY_PLANS),
    consumer(OXY_ONE_CREATOR_PLANS),
    Object.entries(OXY_ONE_BUSINESS_PLANS).map(([name, plan]) => [
      name,
      f.usd(plan.monthlyPrice),
      f.usd(plan.monthlySeatPrice),
      `${f.gb(plan.storageGB)} + ${f.gb(plan.storagePerSeatGB)}`,
      `${f.integer(plan.monthlyCredits)} + ${f.integer(plan.creditsPerSeat)}`,
      f.percent(plan.creditDiscount),
    ]),
  ];
}

/** The figures the paragraphs state, by dictionary key, from the catalogue and the Terms. */
function expectedParagraphFigures(locale: Locale): Record<string, string[]> {
  const f = figures(locale);
  const annual = (plan: { monthlyPrice: number; monthlySeatPrice: number }) => [
    f.usd(onePlanQuote({ name: 'x', ...plan } as OnePlan, 'annual', 0).totalAnnual!),
    f.usd(Math.round(plan.monthlySeatPrice * 12 * 0.8)),
  ];
  return {
    'mention.price': [f.usd(599), f.usd(5750)],
    'allo.price': [f.usd(299)],
    'one.free': [f.gb(2)],
    'one.priceTax': [f.percent(20)],
    'one.family': [f.integer(6)],
    'one.annual': [
      f.percent(20),
      ...Object.values(OXY_ONE_BUSINESS_PLANS).flatMap((plan) => annual(plan)),
    ],
    'one.boost': [f.usd(5000)],
  };
}

describe('the published price schedule', () => {
  test('has the same shape in every language', () => {
    const shape = (locale: Locale) =>
      schedule(locale).sections.map((section) =>
        section.blocks.map((block) =>
          block.kind === 'table' ? `table:${block.table.rows.length}` : block.kind,
        ),
      );
    for (const locale of SUPPORTED_LOCALES) {
      expect(shape(locale)).toEqual(shape('en'));
      expect(schedule(locale).sections.map((section) => section.title)).toContain('Oxy One');
      expect(tables(locale).map((table) => table.rows.map((row) => row[0]))).toEqual(
        tables('en').map((table) => table.rows.map((row) => row[0])),
      );
    }
    expect(tables('en').map((table) => table.label)).toEqual([
      'Personal (individual)',
      'Personal (Family)',
      'Creator',
      'Business',
    ]);
  });

  test('keeps each handwritten language its own number format', () => {
    expect(tables('en')[0]!.rows[2]).toEqual([
      'Pro',
      'US$29.99',
      'US$287.90',
      '100 GB',
      '10,000',
      '10%',
    ]);
    expect(tables('es')[0]!.rows[2]).toEqual([
      'Pro',
      '29,99 US$',
      '287,90 US$',
      '100 GB',
      '10.000',
      '10 %',
    ]);
    expect(tables('ca')[0]!.rows[2]).toEqual([
      'Pro',
      '29,99 US$',
      '287,90 US$',
      '100 GB',
      '10.000',
      '10%',
    ]);
  });

  test('states the same figures in the handwritten languages', () => {
    const figuresOf = (language: Written) =>
      tables(language).map((table) =>
        table.rows.map((row) => [
          row[0],
          ...row.slice(1, 3).map((value) => cents(value, language)),
          row[3],
          ...row
            .slice(4, 5)
            .map((value) => value.split(' + ').map((part) => count(part, language))),
          row[5]!.replace(/\D/g, ''),
        ]),
      );
    expect(figuresOf('es')).toEqual(figuresOf('en'));
    expect(figuresOf('ca')).toEqual(figuresOf('en'));
  });

  test('matches the /one catalogue in src/data/pricing.ts', () => {
    const catalogue: Record<string, Record<string, OnePlan>> = {
      'Personal (individual)': named(OXY_ONE_PERSONAL_PLANS),
      'Personal (Family)': named(OXY_ONE_FAMILY_PLANS),
      Creator: named(OXY_ONE_CREATOR_PLANS),
      Business: named(OXY_ONE_BUSINESS_PLANS),
    };
    for (const language of WRITTEN) {
      for (const table of tables(language)) {
        for (const row of table.rows) {
          const plan = catalogue[tables('en')[tables(language).indexOf(table)]!.label]![row[0]!]!;
          const business = tables(language).indexOf(table) === 3;
          expect(cents(row[1]!, language)).toBe(plan.monthlyPrice);
          if (business) {
            expect(cents(row[2]!, language)).toBe(plan.monthlySeatPrice!);
          } else if (plan.monthlyPrice > 0) {
            expect(cents(row[2]!, language)).toBe(
              onePlanQuote(plan, 'annual', undefined).totalAnnual!,
            );
          }
          const [baseStorage, seatStorage] = row[3]!.split(' + ').map(gigabytes);
          expect(baseStorage).toBe(plan.storageGB);
          expect(seatStorage ?? plan.storagePerSeatGB).toBe(plan.storagePerSeatGB ?? seatStorage);
          const [baseCredits, seatCredits] = row[4]!.split(' + ').map((v) => count(v, language));
          expect(baseCredits ?? 0).toBe(plan.monthlyCredits);
          if (business) expect(seatCredits).toBe(plan.creditsPerSeat!);
          expect(Number.parseInt(row[5]!, 10)).toBe(plan.creditDiscount);
        }
      }
    }
  });

  test("formats every other language's tables from the catalogue, in its own number format", () => {
    for (const locale of SUPPORTED_LOCALES) {
      if (locale === 'es' || locale === 'ca') continue;
      expect(tables(locale).map((table) => table.rows)).toEqual(expectedRows(locale));
    }
  });

  test('states the same figures in the paragraphs of every language', () => {
    for (const locale of SUPPORTED_LOCALES) {
      if (locale === 'es' || locale === 'ca') continue;
      const dictionary = schedule(locale)
        .sections.flatMap((section) => section.blocks)
        .flatMap((block) => (block.kind === 'paragraph' ? [block.text] : []));
      const wanted = expectedParagraphFigures(locale);
      // Paragraphs in page order: the keys are in the order `buildPriceSchedule` reads them.
      const order = [
        'mention.what',
        'mention.price',
        'mention.includes',
        'allo.what',
        'allo.price',
        'one.free',
        'one.priceTax',
        'one.personal',
        'one.family',
        'one.creator',
        'one.business',
        'one.annual',
        'one.boost',
      ];
      expect(dictionary.length).toBe(order.length);
      for (const [key, figs] of Object.entries(wanted)) {
        const text = dictionary[order.indexOf(key)]!;
        for (const figure of figs) expect(text).toContain(figure);
      }
    }
  });

  test('keeps the Business annual line to the catalogue rounding', () => {
    for (const [language, text] of [
      [
        'en',
        'Go US$374.40 plus US$86.40 a seat a year; Pro US$959.90 plus US$182.40; Max US$1,910.40 plus US$278.40; Ultra US$5,750.40 plus US$470.40.',
      ],
      [
        'es',
        'Go 374,40 US$ más 86,40 US$ por puesto al año; Pro 959,90 US$ más 182,40 US$; Max 1.910,40 US$ más 278,40 US$; Ultra 5.750,40 US$ más 470,40 US$.',
      ],
      [
        'ca',
        "Go 374,40 US$ més 86,40 US$ per plaça a l'any; Pro 959,90 US$ més 182,40 US$; Max 1.910,40 US$ més 278,40 US$; Ultra 5.750,40 US$ més 470,40 US$.",
      ],
    ] as const) {
      expect(JSON.stringify(schedule(language))).toContain(text);
    }
    for (const [name, plan] of Object.entries(OXY_ONE_BUSINESS_PLANS)) {
      const quote = onePlanQuote({ name, ...plan }, 'annual', 1);
      expect(quote.totalAnnual).toBeGreaterThan(0);
    }
  });
});

describe('the price schedule text', () => {
  test('publishes none of the editorial artifacts of the Terms extract', () => {
    for (const language of SUPPORTED_LOCALES) {
      const text = JSON.stringify(schedule(language));
      expect(text).not.toMatch(/\(old |removed from the Terms|retirad[oa] de los|retirat dels/i);
      expect(text).not.toMatch(/\b[A-F][1-9]\.\d\b/);
      expect(text).not.toMatch(/\bD\d\./);
      expect(text).not.toContain('<!--');
      expect(text).not.toMatch(/\bA6\b/);
    }
  });

  test('links the Boost allowance to the section of the Terms it now lives in', () => {
    for (const language of SUPPORTED_LOCALES) {
      const links = schedule(language)
        .sections.flatMap((section) => section.blocks)
        .flatMap((block) => (block.kind === 'paragraph' ? parseInlineMarkup(block.text) : []))
        .filter((segment) => segment.kind === 'link');
      expect(links.length).toBe(1);
      expect(links[0]).toMatchObject({ kind: 'link', key: 'termsBoost' });
      expect(links[0]!.text.length).toBeGreaterThan(0);
      // The Spanish and Catalan schedules link their own Terms; the rest link the English Terms,
      // which prevail, because no other language has a translated copy.
      const expected = {
        es: '/es/transparency/legal/terms/#section-24-heading-6',
        ca: '/ca/transparency/legal/terms/#section-24-heading-6',
      }[language as 'es' | 'ca'];
      expect(scheduleLinkHref('termsBoost', language)).toBe(
        expected ?? '/transparency/legal/terms/#section-24-heading-6',
      );
    }
    expect(scheduleLinkHref('unknown', 'en')).toBeUndefined();
  });

  test('keeps the English link labels of the handwritten languages', () => {
    const label = (language: Written) =>
      schedule(language)
        .sections.flatMap((section) => section.blocks)
        .flatMap((block) => (block.kind === 'paragraph' ? parseInlineMarkup(block.text) : []))
        .find((segment) => segment.kind === 'link')!.text;
    expect(label('en')).toBe('section 23.6');
    expect(label('es')).toBe('la sección 23.6');
    expect(label('ca')).toBe('la secció 23.6');
  });

  test('reads bold lead-ins as bold and leaves the rest as text', () => {
    expect(parseInlineMarkup('**Price.** At the date')).toEqual([
      { kind: 'strong', text: 'Price.' },
      { kind: 'text', text: ' At the date' },
    ]);
  });
});
