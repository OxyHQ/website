/**
 * The languages FairCoin's pages are written in — the single authority for
 * which `/<code>/…` URLs exist on fairco.in and under `/faircoin` on oxy.so.
 *
 * FairCoin's copy is its own (`src/components/faircoin/copy/`), so the site
 * dictionaries say nothing about it: a language the Oxy chrome speaks is not a
 * language these pages speak. A URL outside this set 301s to the English page
 * instead of serving English under a second address.
 */
import { DEFAULT_LOCALE } from './i18n/types';

export const FAIRCOIN_TRANSLATION_LOCALES = ['es', 'ca'] as const;
export type FaircoinTranslationLocale = (typeof FAIRCOIN_TRANSLATION_LOCALES)[number];

/** Pages with copy in every language above, as fairco.in addresses them. */
export const FAIRCOIN_TRANSLATED_PAGES: readonly string[] = [
  '/',
  '/wallet',
  '/buy',
  '/bridge',
  '/bridge/deposit',
  '/participate',
  '/pilot',
];

/** `/faircoin/wallet/` → `/wallet`, `/faircoin` → `/`; apex paths pass through. */
export function faircoinApexPath(path: string): string {
  return path.replace(/^\/faircoin(?=\/|$)/, '').replace(/\/+$/, '') || '/';
}

export function hasFaircoinTranslation(path: string, locale?: string): boolean {
  return (
    FAIRCOIN_TRANSLATED_PAGES.includes(faircoinApexPath(path)) &&
    (locale === undefined ||
      locale === DEFAULT_LOCALE ||
      FAIRCOIN_TRANSLATION_LOCALES.some((code) => code === locale))
  );
}
