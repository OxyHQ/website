import type { SeoBrand } from '../lib/seo';

const PRODUCT_IDS = new Set([
  'accounts',
  'alia',
  'allo',
  'astro',
  'atlas',
  'auth',
  'authenticator',
  'clarity',
  'commons',
  'console',
  'crowdsource',
  'dropsea',
  'faircoin',
  'faircoin-explorer',
  'faircoin-wallet',
  'gemies',
  'goway',
  'homiio',
  'horizon',
  'inbox',
  'kaana',
  'mention',
  'mercaria',
  'moovo',
  'move',
  'nilo',
  'noted',
  'oxy',
  'oxy-ai',
  'oxyos',
  'peable',
  'services',
  'syra',
  'tnp',
  'vibbr',
  'wholesale',
  'willo',
]);

const ROUTE_PRODUCTS: Readonly<Record<string, string>> = {
  '': 'oxy',
  '/ai': 'oxy-ai',
  '/apps/m': 'moovo',
  '/apps/pay': 'peable',
  '/astro': 'astro',
  '/clarity': 'clarity',
  '/commons': 'commons',
  '/faircoin': 'faircoin',
  '/faircoin/wallet': 'faircoin-wallet',
  '/homiio': 'homiio',
  '/horizon': 'horizon',
  '/inbox': 'inbox',
  '/mention': 'mention',
  '/mercaria': 'mercaria',
  '/marketplace': 'mercaria',
  '/moovo': 'moovo',
  '/os': 'oxyos',
  '/os/downloads': 'oxyos',
  '/payments': 'peable',
  '/pay': 'peable',
  '/peable': 'peable',
  '/peable/payments': 'peable',
  '/tnp': 'tnp',
};

const FAIRCOIN_PRODUCTS: Readonly<Record<string, string>> = {
  '': 'faircoin',
  '/wallet': 'faircoin-wallet',
};

export function socialCoverPath(product: string): string {
  // Keep the existing asset URL available and give cached previews a revision.
  return `/images/social/${product}.jpg?v=2`;
}

/** Dedicated share art for app pages. Product cards have their own images. */
export function appSocialImage(pathname: string, brand: SeoBrand = 'oxy'): string | undefined {
  const path = pathname.replace(/\/+$/, '');
  const faircoinPath = path.replace(/^\/faircoin(?=\/|$)/, '');
  const product =
    brand === 'faircoin'
      ? FAIRCOIN_PRODUCTS[faircoinPath]
      : (ROUTE_PRODUCTS[path] ?? (path.startsWith('/apps/') ? path.slice(6) : ''));
  return product && PRODUCT_IDS.has(product) ? socialCoverPath(product) : undefined;
}
