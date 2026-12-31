/**
 * The trademark mark goes on the first prominent use of Oxy and Mention on a
 * page, once per brand, and never on a product name. The footer line that says
 * who owns the names is translated in every locale.
 */
import { describe, expect, test } from 'bun:test';
import { markBrand } from '../src/lib/trademark';
import { SUPPORTED_LOCALES } from '../src/lib/i18n/types';
import { dictionary, flatten } from './i18n-test-helpers';

describe('markBrand', () => {
  test('marks the first bare use across the texts and no other', () => {
    expect(markBrand('Oxy', 'About Oxy', 'Oxy began in 2011')).toEqual([
      'About Oxy™',
      'Oxy began in 2011',
    ]);
    expect(markBrand('Oxy', 'Mention', "Mention is Oxy's social network")).toEqual([
      'Mention',
      "Mention is Oxy™'s social network",
    ]);
  });

  test('leaves product names unmarked and reaches the next bare use', () => {
    expect(markBrand('Oxy', 'Oxy One plans', 'Your Oxy ID', 'Sign in to Oxy apps')).toEqual([
      'Oxy One plans',
      'Your Oxy ID',
      'Sign in to Oxy™ apps',
    ]);
    expect(markBrand('Oxy', 'OxyOS', 'Oxy AI', 'Oxy Inference')).toEqual([
      'OxyOS',
      'Oxy AI',
      'Oxy Inference',
    ]);
    expect(markBrand('Mention', 'Mention Watch')).toEqual(['Mention Watch']);
  });

  test('handles a name inside non-Latin text and never marks twice', () => {
    expect(markBrand('Oxy', 'Oxyは、Mentionを手がける会社です。')).toEqual([
      'Oxy™は、Mentionを手がける会社です。',
    ]);
    expect(markBrand('Oxy', 'Oxy™ is the company', 'One Oxy account')).toEqual([
      'Oxy™ is the company',
      'One Oxy account',
    ]);
    expect(markBrand('Mention', 'No brand here')).toEqual(['No brand here']);
  });
});

describe('footer trademark line', () => {
  test.each([...SUPPORTED_LOCALES])(
    '%s names both brands and the owner, with no ®',
    async (locale) => {
      const line = flatten(await dictionary(locale)).get('footer.trademarks');
      expect(line).toBeString();
      expect(line).toContain('Mention');
      expect(line).toContain('Oxy');
      expect(line).toContain('Oxy Platforms, Inc.');
      expect(line).not.toContain('®');
      if (locale !== 'en') {
        expect(line).not.toBe(flatten(await dictionary('en')).get('footer.trademarks'));
      }
    },
  );
});
