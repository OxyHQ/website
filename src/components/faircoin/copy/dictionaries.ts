import type { FaircoinTranslationLocale } from '../../../lib/faircoin-locales';
import ca from './ca';
import en, { type FairCoinCopy } from './en';
import es from './es';

const TRANSLATIONS: Record<FaircoinTranslationLocale, FairCoinCopy> = { es, ca };

export type { FairCoinCopy };

/** English for every language FairCoin is not written in. */
export function faircoinCopy(locale: string): FairCoinCopy {
  return (TRANSLATIONS as Partial<Record<string, FairCoinCopy>>)[locale] ?? en;
}
