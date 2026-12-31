/**
 * The Oxy plan price schedule published on `/one/` (`#price-schedule`).
 *
 * Section 25.2.1 of the Terms says the standard price of each plan, its billing
 * period and what it includes are published on oxy.so/one, so this is the text
 * the Terms point at. The words live in the locale dictionaries (`oneSchedule`
 * in `src/lib/i18n/locales/`), one dictionary per language like the rest of the
 * site, so a visitor loads only their own language. This module owns the shape:
 * which paragraph follows which, and which table sits where.
 *
 * Every figure is written as published, in each language's own number format
 * ("US$5.99" in English, "5,99 US$" in Spanish, "5,99 $" in German); nothing
 * here is computed. `scripts/price-schedule.test.ts` pins every figure to the
 * plan catalogue in `./pricing`, in all fifteen languages.
 *
 * Product names stay as they are in every language (Mention Plus, Allo Plus,
 * Oxy One, Free, Go, Pro, Max, Ultra, Family, Creator, Business, Boost), as the
 * Terms do. A language other than English is a translation of the English text,
 * which prevails (Terms, section 1.5); the section says so
 * (`legalDocument.englishPrevails`).
 *
 * Inline markup in a paragraph: `**bold**` and `[label](linkKey)`, where
 * `linkKey` is a key of `SCHEDULE_LINKS`.
 */

import type { TranslateFn } from '../lib/i18n';
import { localizeLegalHref } from '../lib/transparency';

export interface ScheduleTable {
  /** Accessible name of the table (the plan family's bold lead-in). */
  label: string;
  columns: readonly string[];
  rows: readonly (readonly string[])[];
}

export type ScheduleBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'heading'; text: string }
  | { kind: 'table'; table: ScheduleTable };

export interface ScheduleSection {
  title: string;
  blocks: readonly ScheduleBlock[];
}

export interface PriceSchedule {
  title: string;
  sections: readonly ScheduleSection[];
}

/** Where a `[label](key)` link in a paragraph goes. Paths are the English URLs. */
export const SCHEDULE_LINKS = {
  /** Terms, section 23.6 (Boost, paid promotion): the 6th sub-heading of the 24th section. */
  termsBoost: '/transparency/legal/terms/#section-24-heading-6',
} as const;

export type ScheduleLinkKey = keyof typeof SCHEDULE_LINKS;

/** A link in the language the reader is reading: the Spanish schedule links the Spanish Terms. */
export function scheduleLinkHref(key: string, locale: string): string | undefined {
  const href = (SCHEDULE_LINKS as Record<string, string | undefined>)[key];
  return href === undefined ? undefined : localizeLegalHref(href, locale);
}

/** Tables, in page order, with the rows of each (the plan names are the catalogue's). */
export const SCHEDULE_TABLES = {
  personal: { rows: 5, columns: 6 },
  family: { rows: 4, columns: 6 },
  creator: { rows: 4, columns: 6 },
  business: { rows: 4, columns: 6 },
} as const;

export type ScheduleTableId = keyof typeof SCHEDULE_TABLES;

/**
 * The schedule in the reader's language. A string a language has not
 * translated reads as English (`t` falls back to it), and
 * `scripts/one-i18n.test.ts` fails the build before one can ship.
 */
export function buildPriceSchedule(t: TranslateFn): PriceSchedule {
  const p = (key: string): ScheduleBlock => ({ kind: 'paragraph', text: t(`oneSchedule.${key}`) });
  const table = (id: ScheduleTableId): ScheduleBlock => {
    const { rows, columns } = SCHEDULE_TABLES[id];
    const at = (path: string) => t(`oneSchedule.tables.${id}.${path}`);
    return {
      kind: 'table',
      table: {
        label: at('label'),
        columns: Array.from({ length: columns }, (_, column) => at(`columns.${column}`)),
        rows: Array.from({ length: rows }, (_, row) =>
          Array.from({ length: columns }, (_, column) => at(`rows.${row}.${column}`)),
        ),
      },
    };
  };
  return {
    title: t('oneSchedule.title'),
    sections: [
      {
        title: 'Mention Plus',
        blocks: [p('mention.what'), p('mention.price'), p('mention.includes')],
      },
      { title: 'Allo Plus', blocks: [p('allo.what'), p('allo.price')] },
      {
        title: 'Oxy One',
        blocks: [
          p('one.free'),
          { kind: 'heading', text: t('oneSchedule.one.plansHeading') },
          p('one.priceTax'),
          p('one.personal'),
          table('personal'),
          p('one.family'),
          table('family'),
          p('one.creator'),
          table('creator'),
          p('one.business'),
          table('business'),
          p('one.annual'),
          p('one.boost'),
        ],
      },
    ],
  };
}
