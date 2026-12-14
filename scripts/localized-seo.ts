import { faircoinCopy } from '../src/components/faircoin/copy/dictionaries';
import en from '../src/lib/i18n/locales/en';
import type { LocaleDict } from '../src/lib/i18n/types';

/** Walk a dot-separated key into an object, returning `undefined` on failure. */
function getNested(obj: Record<string, unknown>, path: string): unknown {
  let value: unknown = obj;
  for (const part of path.split('.')) {
    value =
      value && typeof value === 'object' ? (value as Record<string, unknown>)[part] : undefined;
  }
  return value;
}

/** Only routes whose mounted page reads these same dictionary keys belong here.
 * Keep CMS product data and untranslated editorial pages out of this mapping. */
const COPY_KEYS: Record<string, readonly [string, string]> = {
  '/': ['home.seoTitle', 'home.seoDescription'],
  '/pricing': ['pricingHub.pricingPageSeoTitle', 'pricingHub.description'],
  '/one': ['pricing.oneSeoTitle', 'one.seoDescription'],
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
  '/newsroom': ['newsroom.seoTitle', 'newsroom.seoDescription'],
  '/press': ['press.title', 'press.description'],
  '/sustain': ['sustain.seoTitle', 'sustain.seoDescription'],
  '/mention': ['mentionPage.title', 'mentionPage.description'],
};

export function localizedSeoCopy(
  canonicalPath: string,
  dictionary: LocaleDict,
  locale = 'en',
): { title: string; description: string } | null {
  const path = canonicalPath.replace(/\/+$/, '') || '/';
  // FairCoin's landing pages carry their copy with them, not in the site dictionaries.
  const { seo } = faircoinCopy(locale);
  if (path === '/faircoin') return { title: seo.landingTitle, description: seo.landingDescription };
  if (path === '/faircoin/wallet')
    return { title: seo.walletTitle, description: seo.walletDescription };
  const keys = COPY_KEYS[path];
  if (!keys) return null;
  const read = (key: string): string => {
    let value: unknown = dictionary;
    for (const part of key.split('.')) {
      value =
        value && typeof value === 'object' ? (value as Record<string, unknown>)[part] : undefined;
    }
    if (typeof value !== 'string' || !value.trim()) {
      // Fallback to English for locales that don't override the key yet.
      value = getNested(en, key);
    }
    if (typeof value !== 'string' || !value.trim())
      throw new Error(`Missing SEO translation: ${key}`);
    return value;
  };
  return { title: read(keys[0]), description: read(keys[1]) };
}
