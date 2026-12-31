/**
 * `GET /billing/personal-plans` lists each paid plan twice, once billed monthly and
 * once annually, under one display name. /one showed a card for every entry, so each
 * paid plan appeared twice and the annual amount (144.00 USD for Go) sat under "per
 * month". This test runs the catalogue exactly as production sends it through the
 * choice the page makes and through every language's billing-period labels.
 *
 * `scripts/one-i18n.browser.test.ts` checks the rendered cards with the same response.
 */
import { describe, expect, test } from 'bun:test';
import { getOnePlans, onePlanQuote } from '../src/data/pricing';
import { createTranslator } from '../src/lib/i18n/lookup';
import { SUPPORTED_LOCALES, type LocaleDict } from '../src/lib/i18n/types';
import { personalPlanCards } from '../src/lib/personalPlanCards';
import { PERSONAL_PLANS_RESPONSE } from './fixtures/personal-plans';

type Entry = Parameters<typeof personalPlanCards>[0][number] & {
  displayName: string;
  price?: { amountMinorUnits: number };
};
const catalogue = PERSONAL_PLANS_RESPONSE.plans as unknown as Entry[];

const en = (await import('../src/lib/i18n/locales/en')).default as unknown as LocaleDict;
const NAMES = ['Oxy One Free', 'Oxy One Go', 'Oxy One Pro', 'Oxy One Max', 'Oxy One Ultra'];

describe('the personal plan cards', () => {
  test('the production catalogue really lists each paid plan twice', () => {
    expect(catalogue.map((plan) => plan.displayName)).toEqual([
      'Oxy One Free',
      ...['Go', 'Pro', 'Max', 'Ultra'].flatMap((tier) => [`Oxy One ${tier}`, `Oxy One ${tier}`]),
    ]);
  });

  test('monthly billing shows every plan once, at its monthly price', () => {
    const cards = personalPlanCards(catalogue, 'monthly');
    expect(cards.map((plan) => plan.displayName)).toEqual(NAMES);
    expect(cards.map((plan) => plan.price?.interval)).toEqual([
      undefined,
      'month',
      'month',
      'month',
      'month',
    ]);
    expect(cards.map((plan) => plan.price?.amountMinorUnits)).toEqual([
      undefined,
      1500,
      2999,
      9900,
      40000,
    ]);
  });

  test('annual billing shows every plan once, at its annual price and labelled by year', () => {
    const cards = personalPlanCards(catalogue, 'annual');
    expect(cards.map((plan) => plan.displayName)).toEqual(NAMES);
    expect(cards.map((plan) => plan.price?.interval)).toEqual([
      undefined,
      'year',
      'year',
      'year',
      'year',
    ]);
    expect(cards.map((plan) => plan.price?.amountMinorUnits)).toEqual([
      undefined,
      14400,
      28790,
      95040,
      384000,
    ]);
  });

  test('the annual amount is what the grid above charges for twelve months', () => {
    const grid = getOnePlans('personal');
    for (const card of personalPlanCards(catalogue, 'annual')) {
      if (!card.price) continue;
      const tier = grid.find((plan) => `Oxy One ${plan.name}` === card.displayName)!;
      expect(card.price.amountMinorUnits).toBe(
        onePlanQuote(tier, 'annual', undefined).totalAnnual!,
      );
    }
  });

  test('keeps the catalogue order and the entries themselves', () => {
    const cards = personalPlanCards(catalogue, 'annual');
    expect(cards.map((plan) => plan.offerId)).toEqual([
      'oxy_one_personal_free',
      'oxy_one_personal_go_annual',
      'oxy_one_personal_pro_annual',
      'oxy_one_personal_max_annual',
      'oxy_one_personal_ultra_annual',
    ]);
    for (const card of cards) expect(catalogue).toContain(card);
  });

  test('a plan with no offer for the period is not offered on it', () => {
    const monthlyOnly = catalogue.filter((plan) => !plan.offerId.endsWith('_annual'));
    // Free has no price, so it stays; no monthly amount is shown as annual.
    expect(personalPlanCards(monthlyOnly, 'annual').map((plan) => plan.displayName)).toEqual([
      'Oxy One Free',
    ]);
    expect(personalPlanCards(monthlyOnly, 'monthly').map((plan) => plan.displayName)).toEqual(
      NAMES,
    );
    const annualOnly = catalogue.filter((plan) => !plan.offerId.endsWith('_monthly'));
    expect(personalPlanCards(annualOnly, 'monthly').map((plan) => plan.displayName)).toEqual([
      'Oxy One Free',
    ]);
  });

  test('a renamed or translated display name neither splits nor merges plans', () => {
    // Offers of one plan are matched by their `oxy_one` capability, so differing names
    // still make one card, and one shared name makes five.
    const renamed = catalogue.map((plan, index) => ({ ...plan, displayName: `Name ${index}` }));
    expect(personalPlanCards(renamed, 'annual').map((plan) => plan.offerId)).toEqual(
      personalPlanCards(catalogue, 'annual').map((plan) => plan.offerId),
    );
    const twice = [...catalogue, { ...catalogue[1]!, displayName: 'Go', offerId: 'go_again' }];
    expect(personalPlanCards(twice, 'monthly')).toHaveLength(5);
    const sameName = catalogue.map((plan) => ({ ...plan, displayName: 'Oxy One' }));
    expect(personalPlanCards(sameName, 'monthly')).toHaveLength(5);
  });

  test('every production plan carries a distinct oxy_one tier', () => {
    const tiers = catalogue.flatMap((plan) =>
      plan.benefits
        .map(({ benefit }) => benefit as { kind: string; productId?: string; key?: string })
        .filter((benefit) => benefit.kind === 'capability' && benefit.productId === 'oxy_one')
        .map((benefit) => benefit.key),
    );
    expect(tiers).toEqual(['free', 'go', 'go', 'pro', 'pro', 'max', 'max', 'ultra', 'ultra']);
  });

  test('an entry with no oxy_one capability is never merged on a guess', () => {
    const bare = [
      { ...catalogue[1]!, benefits: [] },
      { ...catalogue[1]!, benefits: [], offerId: 'another_monthly' },
    ];
    expect(personalPlanCards(bare, 'monthly')).toHaveLength(2);
  });

  test('the same plan in another audience is another plan', () => {
    const creator = { ...catalogue[1]!, audience: 'creator', offerId: 'creator_go_monthly' };
    expect(personalPlanCards([...catalogue, creator], 'monthly')).toHaveLength(6);
  });
});

describe('the billing period label in every language', () => {
  for (const locale of SUPPORTED_LOCALES) {
    test(`${locale} names both periods, and they differ`, async () => {
      const dict = (await import(`../src/lib/i18n/locales/${locale}`)).default as LocaleDict;
      const t = createTranslator(dict, en);
      expect(t('one.yearly').length).toBeGreaterThan(0);
      expect(t('one.yearly')).not.toBe(t('one.monthly'));
      // A missing key would fall back to English silently.
      if (locale !== 'en') expect(t('one.yearly')).not.toBe(createTranslator(en, en)('one.yearly'));
    });
  }
});
