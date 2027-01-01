/**
 * For the anchors the chrome renders by hand (external product sites, the
 * footer's social links): an `href` in the language of the current page.
 * Internal routes get the locale prefix and Mention links its `?hl=`. Routed
 * links do the same through `Link` in `./navigation`.
 */
import { useCallback, useContext } from 'react';
import { UNSAFE_LocationContext } from 'react-router-dom';
import { canonicalTo } from './canonicalPath';
import { isFairCoinHost } from './host';
import { localeOfPath, localizeHref } from './localizedLinks';

/**
 * Outside a router (`renderMarkdownBody`, a static page with no address) there
 * is no page to be in the language of, and the href comes back as it was.
 */
export function useLocalizedHref(): (href: string) => string {
  const pathname = useContext(UNSAFE_LocationContext)?.location.pathname;
  const locale = pathname === undefined ? null : localeOfPath(pathname);
  return useCallback(
    (href: string) => {
      const canonical = canonicalTo(href);
      return typeof canonical === 'string'
        ? localizeHref(canonical, locale, { faircoinApex: isFairCoinHost() })
        : href;
    },
    [locale],
  );
}
