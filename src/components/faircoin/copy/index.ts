import { useCallback } from 'react';
import { DEFAULT_LOCALE, useTranslation } from '../../../lib/i18n';
import { fc } from '../../../lib/faircoin-links';
import { hasFaircoinTranslation } from '../../../lib/faircoin-locales';
import { faircoinCopy, type FairCoinCopy } from './dictionaries';

export { faircoinCopy, type FairCoinCopy };

export function useFairCoinCopy(): FairCoinCopy {
  return faircoinCopy(useTranslation().locale);
}

/**
 * An internal FairCoin link that keeps the reader's language where the target
 * page is written in it. `path` is the fairco.in path (`/wallet/`).
 */
export function useFairCoinHref() {
  const { locale } = useTranslation();
  return useCallback(
    (path: string) =>
      locale !== DEFAULT_LOCALE && hasFaircoinTranslation(path, locale)
        ? `/${locale}${fc(path)}`
        : fc(path),
    [locale],
  );
}
