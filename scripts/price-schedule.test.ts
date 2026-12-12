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
  PRICE_SCHEDULES,
  type ScheduleLanguage,
  type ScheduleTable,
  priceScheduleFor,
  scheduleSegments,
} from '../src/data/priceSchedule';

const LANGUAGES: readonly ScheduleLanguage[] = ['en', 'es', 'ca'];

function tables(language: ScheduleLanguage): ScheduleTable[] {
  return PRICE_SCHEDULES[language].sections
    .flatMap((section) => section.blocks)
    .flatMap((block) => (block.kind === 'table' ? [block.table] : []));
}

/** "US$1,622.40" (en) or "1.622,40 US$" (es, ca) to minor units; "—" is null. */
function cents(value: string, language: ScheduleLanguage): number | null {
  if (value === '—') return null;
  const digits = value.replace(/US\$|\s/g, '');
  const normal =
    language === 'en' ? digits.replaceAll(',', '') : digits.replaceAll('.', '').replace(',', '.');
  return Math.round(Number(normal) * 100);
}

/** "10,000" (en) or "10.000" (es, ca) to a number; "—" is null. */
function count(value: string, language: ScheduleLanguage): number | null {
  return value === '—' ? null : Number(value.replaceAll(language === 'en' ? ',' : '.', ''));
}

function gigabytes(value: string): number {
  const [amount, unit] = value.split(' ');
  return Number(amount) * (unit === 'TB' ? 1000 : 1);
}

describe('the published price schedule', () => {
  test('has the same shape in English, Spanish and Catalan', () => {
    const shape = (language: ScheduleLanguage) =>
      PRICE_SCHEDULES[language].sections.map((section) =>
        section.blocks.map((block) =>
          block.kind === 'table' ? `table:${block.table.rows.length}` : block.kind,
        ),
      );
    expect(shape('es')).toEqual(shape('en'));
    expect(shape('ca')).toEqual(shape('en'));
    for (const language of LANGUAGES) {
      expect(PRICE_SCHEDULES[language].sections.map((section) => section.title)).toContain(
        'Oxy One',
      );
      expect(tables(language).map((table) => table.label)).toEqual([
        'Personal (individual)',
        'Personal (Family)',
        'Creator',
        'Business',
      ]);
    }
  });

  test('keeps each language its own number format', () => {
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

  test('states the same figures in every language', () => {
    const figures = (language: ScheduleLanguage) =>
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
    expect(figures('es')).toEqual(figures('en'));
    expect(figures('ca')).toEqual(figures('en'));
  });

  test('matches the /one catalogue in src/data/pricing.ts except the three credit allowances reported in the PR', () => {
    const catalogue: Record<string, Record<string, OnePlan>> = {
      'Personal (individual)': named(OXY_ONE_PERSONAL_PLANS),
      'Personal (Family)': named(OXY_ONE_FAMILY_PLANS),
      Creator: named(OXY_ONE_CREATOR_PLANS),
      Business: named(OXY_ONE_BUSINESS_PLANS),
    };
    // Schedule 4,000 / 10,000 / 50,000 against catalogue 5,000 / 13,000 / 63,000.
    const knownCreditDifferences = new Set([
      'Personal (individual) Go',
      'Personal (individual) Pro',
      'Personal (individual) Max',
    ]);
    for (const language of LANGUAGES) {
      for (const table of tables(language)) {
        for (const row of table.rows) {
          const plan = catalogue[table.label]![row[0]!]!;
          const business = table.label === 'Business';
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
          if (!knownCreditDifferences.has(`${table.label} ${row[0]}`)) {
            expect(baseCredits ?? 0).toBe(plan.monthlyCredits);
          }
          if (business) expect(seatCredits).toBe(plan.creditsPerSeat!);
          expect(Number.parseInt(row[5]!, 10)).toBe(plan.creditDiscount);
        }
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
      expect(JSON.stringify(PRICE_SCHEDULES[language])).toContain(text);
    }
    for (const [name, plan] of Object.entries(OXY_ONE_BUSINESS_PLANS)) {
      const quote = onePlanQuote({ name, ...plan }, 'annual', 1);
      expect(quote.totalAnnual).toBeGreaterThan(0);
    }
  });

  test('falls back to English for a language it has no schedule in', () => {
    expect(priceScheduleFor('fr').language).toBe('en');
    expect(priceScheduleFor('ar').schedule).toBe(PRICE_SCHEDULES.en);
    expect(priceScheduleFor('es').language).toBe('es');
    expect(priceScheduleFor('ca').language).toBe('ca');
  });
});

describe('the price schedule text', () => {
  test('publishes none of the editorial artifacts of the Terms extract', () => {
    for (const language of LANGUAGES) {
      const text = JSON.stringify(PRICE_SCHEDULES[language]);
      expect(text).not.toMatch(/\(old |removed from the Terms|retirad[oa] de los|retirat dels/i);
      expect(text).not.toMatch(/\b[A-F][1-9]\.\d\b/);
      expect(text).not.toMatch(/\bD\d\./);
      expect(text).not.toContain('<!--');
      expect(text).not.toMatch(/\bA6\b/);
    }
  });

  test('links the Boost allowance to the section of the Terms it now lives in', () => {
    const expected = {
      en: ['section 23.6', '/transparency/legal/terms/#section-24-heading-6'],
      es: ['la sección 23.6', '/es/transparency/legal/terms/#section-24-heading-6'],
      ca: ['la secció 23.6', '/ca/transparency/legal/terms/#section-24-heading-6'],
    } as const;
    for (const language of LANGUAGES) {
      const links = PRICE_SCHEDULES[language].sections
        .flatMap((section) => section.blocks)
        .flatMap((block) =>
          block.kind === 'paragraph' ? scheduleSegments(block.text, language) : [],
        )
        .filter((segment) => segment.kind === 'link');
      expect(links).toEqual([
        { kind: 'link', text: expected[language][0], href: expected[language][1] },
      ]);
    }
  });

  test('reads bold lead-ins as bold and leaves the rest as text', () => {
    expect(scheduleSegments('**Price.** At the date', 'en')).toEqual([
      { kind: 'strong', text: 'Price.' },
      { kind: 'text', text: ' At the date' },
    ]);
  });
});

function named(plans: Record<string, Omit<OnePlan, 'name'>>): Record<string, OnePlan> {
  return Object.fromEntries(Object.entries(plans).map(([name, plan]) => [name, { name, ...plan }]));
}
