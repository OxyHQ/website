import { hasFaircoinTranslation } from './faircoin-locales';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from './i18n/types';

/**
 * How fairco.in names the pages it serves.
 *
 * The app mounts every FairCoin page twice: at the root of fairco.in
 * (`/buy/`) and under `/faircoin` on oxy.so (`/faircoin/buy/`). The build
 * writes one document per page, at the oxy.so address, and the edge serves that
 * same document on the apex. So on fairco.in the `/faircoin/…` address is a
 * second URL for a page that already has one.
 */

/** Every page the app routes on fairco.in, by its apex name. */
export const FAIRCOIN_PAGES = [
  'wallet',
  'buy',
  'bridge',
  'bridge/deposit',
  'unwrap',
  'redeem',
  'participate',
  'pilot',
] as const;

/**
 * The pages whose prerendered document the edge serves on the apex, with the
 * landing (`/`) and the participation pages (`faircoin-participation-routes.ts`).
 * `redeem` is a client-side alias of `unwrap` and has no document of its own.
 */
export const FAIRCOIN_APP_DOCUMENT_PAGES = [
  'wallet',
  'buy',
  'bridge',
  'bridge/deposit',
  'unwrap',
] as const;

function isFaircoinPage(value: string | undefined): value is (typeof FAIRCOIN_PAGES)[number] {
  return FAIRCOIN_PAGES.some((page) => page === value);
}

/**
 * Where a fairco.in `/faircoin/…` address lives, as a path with its trailing
 * slash, or `null` when the path is not one of the duplicated page addresses.
 *
 * The language is kept only where the page is written in it: a target that
 * would itself redirect to the English page is never named, so a retired
 * address reaches its final URL in one hop. Assets under `/faircoin/`
 * (`/faircoin/objects/…`, `/faircoin/wallet/friends.webp`) are not pages and
 * are left alone.
 */
export function faircoinLegacyTarget(pathname: string): string | null {
  const segments = pathname.split('/').filter(Boolean);
  const locale = SUPPORTED_LOCALES.find((code) => code === segments[0]);
  if (locale) segments.shift();
  if (segments.shift() !== 'faircoin') return null;
  // A page name can span two segments (`bridge/deposit`); anything that is not
  // exactly one is an asset or a path that is not ours.
  const page = segments.join('/');
  if (page !== '' && !isFaircoinPage(page)) return null;
  const apex = page ? `/${page}/` : '/';
  const keepsLocale = locale && locale !== DEFAULT_LOCALE && hasFaircoinTranslation(apex, locale);
  return `${keepsLocale ? `/${locale}` : ''}${apex}`;
}

/**
 * The prerendered document the edge serves for an apex path (`/buy`, `/es`),
 * or `null` when the path has no shared document. `barePath` carries no locale.
 */
export function faircoinAppDocument(barePath: string, locale?: string): string | null {
  const page = barePath.replace(/^\/+|\/+$/g, '');
  const prefix = locale ? `/${locale}` : '';
  if (page === '') return `${prefix}/faircoin/`;
  const known = FAIRCOIN_APP_DOCUMENT_PAGES.find((name) => name === page);
  return known ? `${prefix}/faircoin/${known}/` : null;
}
