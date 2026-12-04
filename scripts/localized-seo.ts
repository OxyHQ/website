import { FAIRCOIN_TODAY_PATH, faircoinTodayTitle } from '../src/data/faircoinToday';
import type { LocaleDict } from '../src/lib/i18n/types';

/** Only routes whose mounted page reads these same dictionary keys belong here.
 * Keep CMS product data and untranslated editorial pages out of this mapping. */
const COPY_KEYS: Record<string, readonly [string, string]> = {
  '/': ['home.seoTitle', 'home.seoDescription'],
  '/pricing': ['pricingHub.seoTitle', 'pricingHub.description'],
  '/one': ['pricing.seoTitle', 'one.lead'],
  '/store': ['store.title', 'store.description'],
  '/bloom': ['bloom.seoTitle', 'bloom.description'],
  '/company': ['company.seoTitle', 'company.seoDescription'],
  '/enterprise': ['enterprisePage.seoTitle', 'enterprisePage.seoDescription'],
  '/faircoin/participate': [
    'faircoinParticipation.participateTitle',
    'faircoinParticipation.participateDescription',
  ],
  '/faircoin/pilot': ['faircoinParticipation.pilotTitle', 'faircoinParticipation.pilotDescription'],
  '/help': ['help.seoTitle', 'help.seoDescription'],
  '/press': ['press.title', 'press.description'],
  [FAIRCOIN_TODAY_PATH]: ['home.faircoinTitle', 'home.faircoinDescription'],
};

export function localizedSeoCopy(
  canonicalPath: string,
  dictionary: LocaleDict,
): { title: string; description: string } | null {
  const route = canonicalPath.replace(/\/+$/, '') || '/';
  const keys = COPY_KEYS[route];
  if (!keys) return null;
  const read = (key: string): string => {
    let value: unknown = dictionary;
    for (const part of key.split('.')) {
      value =
        value && typeof value === 'object' ? (value as Record<string, unknown>)[part] : undefined;
    }
    if (typeof value !== 'string' || !value.trim())
      throw new Error(`Missing SEO translation: ${key}`);
    return value;
  };
  const title = read(keys[0]);
  return {
    title: route === FAIRCOIN_TODAY_PATH ? faircoinTodayTitle(title) : title,
    description: read(keys[1]),
  };
}
