/**
 * The support inbox in all 15 locales. `t` falls back to English silently, so
 * this refuses a string a locale lacks, left in English, or with other
 * placeholders, and a plural form its language needs.
 */
import { describe, expect, test } from 'bun:test';
import { SUPPORTED_LOCALES, type Locale } from '../src/lib/i18n/types';
import { createSupportText } from '../src/lib/support-staff/strings';
import type { AdminSupportStrings } from '../src/lib/i18n/locales/admin-support/en';
import { flatten, placeholders } from './i18n-test-helpers';

/** Words a language shares with English, and are right there. Anything else must differ. */
const SAME_AS_ENGLISH: Readonly<Record<string, readonly Locale[]>> = {
  nav: ['de'],
  title: ['de'],
  'filters.status': ['de', 'id'],
  'filters.me': ['it'],
  'channel.widget': ['es', 'fr', 'de', 'it', 'pt'],
  'channel.email': ['it', 'id'],
  'list.label': ['es', 'fr', 'de', 'pt'],
  'ticket.name': ['de'],
  'ticket.email': ['it', 'id'],
  'transcript.heading': ['fr'],
  'transcript.system': ['de'],
};

async function strings(locale: Locale): Promise<AdminSupportStrings> {
  return (await import(`../src/lib/i18n/locales/admin-support/${locale}`)).default;
}

/** Plural forms differ per language by design and have their own test. */
function copy(source: AdminSupportStrings): Map<string, string> {
  return new Map([...flatten(source)].filter(([key]) => !key.startsWith('messageCount.')));
}

const en = copy(await strings('en'));

describe('the support inbox strings', () => {
  test('English declares them', () => {
    expect(en.size).toBeGreaterThan(130);
  });

  for (const locale of SUPPORTED_LOCALES.filter((code) => code !== 'en')) {
    test(`${locale} has every string, translated, with the same placeholders`, async () => {
      const own = copy(await strings(locale));
      const missing: string[] = [];
      const english: string[] = [];
      const broken: string[] = [];
      for (const [key, source] of en) {
        const text = own.get(key);
        if (text === undefined || text.trim() === '') {
          missing.push(key);
          continue;
        }
        if (text === source && !(SAME_AS_ENGLISH[key] ?? []).includes(locale)) english.push(key);
        if (placeholders(text).join() !== placeholders(source).join()) broken.push(key);
      }
      const unknown = [...own.keys()].filter((key) => !en.has(key));
      expect({ missing, english, broken, unknown }).toEqual({
        missing: [],
        english: [],
        broken: [],
        unknown: [],
      });
    });
  }

  for (const locale of SUPPORTED_LOCALES)
    test(`${locale} has exactly the plural forms its language uses`, async () => {
      const categories = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
      const { messageCount } = await strings(locale);
      expect(Object.keys(messageCount).sort()).toEqual([...categories].sort());
    });
});

describe('formatting', () => {
  const text = async (locale: Locale) => createSupportText(locale, await strings(locale));

  test('counts take the plural form of their language', async () => {
    const ru = await text('ru');
    expect([1, 3, 5].map(ru.messageCount)).toEqual(['1 сообщение', '3 сообщения', '5 сообщений']);
    const ar = await text('ar');
    expect(ar.messageCount(2)).toBe('رسالتان');
    expect((await text('en')).messageCount(1)).toBe('1 message');
    expect((await text('de')).messageCount(1234)).toBe('1.234 Nachrichten');
  });

  test('dates follow the language, and an unreadable one is shown as it came', async () => {
    const iso = '2027-01-02T12:00:00Z';
    expect((await text('es')).dateTime(iso)).toContain('ene');
    expect((await text('ja')).dateTime(iso)).toContain('2027/01/02');
    expect((await text('es')).dateTime('soon')).toBe('soon');
  });

  test('a value inside an Arabic sentence is isolated, so an address is not reordered', async () => {
    const values = { email: 'ada@example.com' };
    expect((await text('ar')).t('reply.toEmail', values)).toContain('\u2068ada@example.com\u2069');
    expect((await text('en')).t('reply.toEmail', values)).toBe(
      'It will be emailed to ada@example.com.',
    );
  });
});
