import { SUPPORTED_LOCALES } from './i18n/types';

function unlocalizedPath(pathname: string) {
  const segments = pathname.split('/').filter(Boolean);
  if (SUPPORTED_LOCALES.some((locale) => locale === segments[0])) segments.shift();
  return `/${segments.join('/')}`;
}

export function siteLayout(pathname: string) {
  const path = unlocalizedPath(pathname);
  // One's five-column comparison and its sticky titles share the wide frame.
  return /^\/(?:bloom|horizon|newsroom|mercaria|developers\/docs|apps|admin|one)(?:\/|$)/.test(path)
    ? 'wide'
    : 'editorial';
}

/** The same opening surface survives static HTML, a lazy route, and its mounted scene. */
export function marketingCanvasClass(pathname: string, faircoinHost = false): string {
  const path = unlocalizedPath(pathname);
  if (path === '/faircoin/wallet' || (faircoinHost && path === '/wallet')) {
    return 'faircoin-editorial-dark bg-surface';
  }
  if (path === '/mention') return 'mention-theme mention-opening';
  if (path === '/homiio') return 'homiio-landing-theme bg-secondary';
  if (
    path === '/faircoin' ||
    path === '/faircoin/bridge' ||
    path === '/faircoin/buy' ||
    path === '/faircoin/participate' ||
    path === '/faircoin/pilot' ||
    (faircoinHost &&
      (path === '/' ||
        path === '/bridge' ||
        path === '/buy' ||
        path === '/participate' ||
        path === '/pilot'))
  ) {
    return 'faircoin-editorial bg-card';
  }
  return path === '/horizon' ? 'oxy-ecosystem bg-background' : '';
}
