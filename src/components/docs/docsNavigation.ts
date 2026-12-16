import { localeFromPath } from '../../lib/i18n/locale-preference';

/**
 * The translated Developers landing links to the one published Docs tree.
 * Only keep a locale when navigating within an already prefixed Docs session.
 */
export function docsNavigationPrefix(pathname: string) {
  const locale = localeFromPath(pathname);
  if (!locale) return '';
  const root = `/${locale}/developers/docs`;
  return pathname === root || pathname.startsWith(`${root}/`) ? `/${locale}` : '';
}
