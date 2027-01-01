/**
 * `GET /billing/personal-plans` names every benefit in English ("2 GB shared
 * storage", "4000 monthly credits", "5% credit-pack discount") and gives its
 * unit as an English word ("percent"). /one prints those benefits in every
 * language, so it must compose each line from the locale dictionary and the
 * structured fields instead of printing the API's words. This test feeds the
 * catalogue exactly as the API sends it through every language.
 *
 * `scripts/one-i18n.browser.test.ts` checks the rendered page with the same
 * response.
 */
import { describe, expect, test } from 'bun:test';
import { OXY_ONE_PERSONAL_PLANS } from '../src/data/pricing';
import {
  benefitLabel,
  benefitValue,
  publicBenefitName,
  type PlanBenefitEntry,
} from '../src/lib/oneBenefits';
import { createTranslator } from '../src/lib/i18n/lookup';
import { SUPPORTED_LOCALES, type LocaleDict } from '../src/lib/i18n/types';
import { PERSONAL_PLANS_RESPONSE } from './fixtures/personal-plans';

const en = (await import('../src/lib/i18n/locales/en')).default as unknown as LocaleDict;
const translator = async (locale: string) =>
  createTranslator(
    (await import(`../src/lib/i18n/locales/${locale}`)).default as unknown as LocaleDict,
    en,
  );

/** What the API's English names are made of: none of it may reach a reader of another language. */
const ENGLISH_PHRASE =
  /shared storage|monthly credits|credit-pack|credit pack|\bpercent\b|discount/i;

interface Offer {
  offerId: string;
  displayName: string;
  benefits: PlanBenefitEntry[];
}
const offers = PERSONAL_PLANS_RESPONSE.plans as unknown as Offer[];
const paid = offers.filter((plan) => plan.offerId.endsWith('_monthly'));
const entries = offers.flatMap((plan) => plan.benefits);
const quotas = entries.filter((entry) => entry.benefit.kind === 'quota');

describe('the personal plan catalogue as the API sends it', () => {
  test('has the quotas and the capability that carry English words', () => {
    expect(paid.map((plan) => plan.displayName)).toEqual([
      'Oxy One Go',
      'Oxy One Pro',
      'Oxy One Max',
      'Oxy One Ultra',
    ]);
    const english = entries.map((entry) => entry.displayName).join('\n');
    expect(english).toContain('GB shared storage');
    expect(english).toContain('Noted+ shared storage');
    expect(english).toContain('monthly credits');
    expect(english).toContain('credit-pack discount');
  });

  test('agrees with the catalogue the page shows beside it', () => {
    for (const plan of paid) {
      const tier = plan.displayName.replace('Oxy One ', '') as keyof typeof OXY_ONE_PERSONAL_PLANS;
      const credits = plan.benefits.find((entry) => entry.benefit.key === 'monthly_credits')!;
      const discount = plan.benefits.find((entry) => entry.benefit.key === 'credit_pack_discount')!;
      const storage = plan.benefits.find((entry) => entry.benefit.key === 'storage_bytes')!;
      const catalogue = OXY_ONE_PERSONAL_PLANS[tier];
      expect((credits.benefit as { included: number }).included).toBe(catalogue.monthlyCredits);
      expect((discount.benefit as { included: number }).included).toBe(catalogue.creditDiscount);
      expect((storage.benefit as { included: number }).included).toBe(catalogue.storageGB * 1e9);
    }
  });
});

describe('a benefit in every language', () => {
  for (const locale of SUPPORTED_LOCALES) {
    test(`${locale} prints no English benefit name or unit`, async () => {
      const t = await translator(locale);
      for (const entry of entries) {
        const label = benefitLabel(entry, t, locale);
        const value = benefitValue(entry, t, locale) ?? '';
        if (locale === 'en') continue;
        expect(`${entry.displayName} → ${label}`).not.toMatch(
          new RegExp(`→.*(${ENGLISH_PHRASE.source})`, 'i'),
        );
        expect(`${entry.displayName} → ${value}`).not.toMatch(
          new RegExp(`→.*(${ENGLISH_PHRASE.source})`, 'i'),
        );
        if (entry.benefit.kind === 'quota') expect(label).not.toBe(entry.displayName);
      }
    });

    test(`${locale} formats the figures for the language`, async () => {
      const t = await translator(locale);
      for (const entry of quotas) {
        if (entry.benefit.kind !== 'quota' || entry.benefit.key !== 'monthly_credits') continue;
        const figure = entry.benefit.included.toLocaleString(locale);
        expect(benefitLabel(entry, t, locale)).toContain(figure);
        expect(benefitValue(entry, t, locale)).toContain(figure);
      }
      // Grouping follows the language: 10,000 in English, 10.000 in Spanish, German and Catalan,
      // 10 000 (narrow no-break space) in French. Spanish leaves four digits ungrouped.
      const pro = quotas.find(
        (entry) => entry.benefit.kind === 'quota' && entry.benefit.included === 10000,
      ) as PlanBenefitEntry;
      expect(benefitLabel(pro, t, locale)).toContain((10000).toLocaleString(locale));
      if (locale === 'en') expect(benefitLabel(pro, t, locale)).toContain('10,000');
      if (locale === 'es' || locale === 'de' || locale === 'ca')
        expect(benefitLabel(pro, t, locale)).toContain('10.000');
      if (locale === 'fr') expect(benefitLabel(pro, t, locale)).toContain('10\u202f000');
    });
  }

  test('Spanish reads as Spanish', async () => {
    const t = await translator('es');
    const byName = (name: string) =>
      entries.find((entry) => entry.displayName === name) as PlanBenefitEntry;
    expect(benefitLabel(byName('2 GB shared storage'), t, 'es')).toBe(
      '2 GB de almacenamiento compartido',
    );
    expect(benefitLabel(byName('Noted+ shared storage'), t, 'es')).toBe(
      'Almacenamiento compartido de Noted+',
    );
    expect(benefitLabel(byName('4000 monthly credits'), t, 'es')).toBe('4000 créditos al mes');
    expect(benefitLabel(byName('10000 monthly credits'), t, 'es')).toBe('10.000 créditos al mes');
    expect(benefitValue(byName('50000 monthly credits'), t, 'es')).toBe('50.000 créditos');
    expect(benefitLabel(byName('5% credit-pack discount'), t, 'es')).toBe(
      '5\u00a0% de descuento en paquetes de créditos',
    );
    expect(benefitValue(byName('5% credit-pack discount'), t, 'es')).toBe('5\u00a0%');
    expect(benefitValue(byName('2 TB shared storage'), t, 'es') ?? '').toBe('2 TB');
  });

  test('a benefit the site has not learned shows the API name instead of vanishing', async () => {
    const t = await translator('es');
    const unknown: PlanBenefitEntry = {
      displayName: 'Something new',
      benefit: { kind: 'quota', productId: 'x', key: 'new_thing', unit: 'seat', included: 3 },
    };
    expect(benefitLabel(unknown, t, 'es')).toBe('Something new');
    expect(benefitValue(unknown, t, 'es')).toBe('3 seat');
  });
});

describe('the retired Alia name in the billing catalogue', () => {
  test('is shown as Gemies, and only when it leads the name', () => {
    expect(publicBenefitName('Alia Go')).toBe('Gemies Go');
    expect(publicBenefitName('Alia Ultra')).toBe('Gemies Ultra');
    expect(publicBenefitName('Alia · monthly credits')).toBe('Gemies · monthly credits');
    expect(publicBenefitName('Alia')).toBe('Gemies');
    expect(publicBenefitName('Mention Plus')).toBe('Mention Plus');
    expect(publicBenefitName('Australia Go')).toBe('Australia Go');
    expect(publicBenefitName('Aliases')).toBe('Aliases');
  });
});
