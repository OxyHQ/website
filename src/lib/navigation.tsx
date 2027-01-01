/**
 * `Link`, `NavLink` and `Navigate` that resolve to the canonical URL, and, on a
 * page under `/es/…` or `/ca/…`, to the page's translation when there is one.
 *
 * Import these instead of the react-router originals — Biome's
 * `noRestrictedImports` in `biome.jsonc` enforces it, and `scripts/internal-links.test.ts` fails
 * the build on a hand-written anchor that skips both. The normalisation itself,
 * and why it exists, lives in `./canonicalPath`.
 */
import { forwardRef, useCallback } from 'react';
import {
  Link as RouterLink,
  useLocation,
  NavLink as RouterNavLink,
  Navigate as RouterNavigate,
  useNavigate as useRouterNavigate,
  type LinkProps,
  type NavLinkProps,
  type NavigateProps,
  type NavigateOptions,
  type To,
} from 'react-router-dom';
import { canonicalTo } from './canonicalPath';
import { isFairCoinHost } from './host';
import { localeOfPath, localizeHref } from './localizedLinks';
import type { Locale } from './i18n/types';

/**
 * `href` in the language of the page it sits on, when that translation exists
 * (`./localizedLinks`). The address decides the language, so an English page
 * links to English and `/es/…` to Spanish, whatever the reader's stored
 * preference is.
 */
function localizeTo(to: To, locale: Locale | null): To {
  if (!locale) return to;
  const options = { faircoinApex: isFairCoinHost() };
  if (typeof to === 'string') return localizeHref(to, locale, options);
  if (!to.pathname) return to;
  const { pathname, ...rest } = to;
  return { ...rest, pathname: localizeHref(pathname, locale, options) };
}

/** What a link adds to the router's own props. */
interface LocalizedLinkProps {
  /**
   * The locales this link's target is translated into, when that is data the
   * caller has (a Newsroom post). The link stays on the default-language URL
   * for any other locale. Omit it for a page whose translation is a fact about
   * the route, which is almost all of them.
   */
  translatedLocales?: readonly string[];
}

function useLinkTo(to: To, translatedLocales?: readonly string[]): To {
  const locale = localeOfPath(useLocation().pathname);
  const canonical = canonicalTo(to);
  if (translatedLocales && locale && !translatedLocales.includes(locale)) return canonical;
  return localizeTo(canonical, locale);
}

export const Link = forwardRef<HTMLAnchorElement, LinkProps & LocalizedLinkProps>(function Link(
  { to, translatedLocales, ...rest },
  ref,
) {
  const target = useLinkTo(to, translatedLocales);
  return <RouterLink ref={ref} to={target} {...rest} />;
});

export const NavLink = forwardRef<HTMLAnchorElement, NavLinkProps & LocalizedLinkProps>(
  function NavLink({ to, translatedLocales, ...rest }, ref) {
    const target = useLinkTo(to, translatedLocales);
    return <RouterNavLink ref={ref} to={target} {...rest} />;
  },
);

/**
 * A client-side redirect lands a URL in the address bar, and that is the URL
 * people copy and share. Sending them to the slash-less form would hand them
 * one that 308s.
 */
export function Navigate({ to, ...rest }: NavigateProps) {
  const target = useLinkTo(to);
  return <RouterNavigate to={target} {...rest} />;
}

/**
 * `useNavigate`, normalising the path it pushes. Same reason as `Navigate`:
 * whatever ends up in the address bar is what gets copied and shared.
 */
export function useNavigate(): ReturnType<typeof useRouterNavigate> {
  const navigate = useRouterNavigate();
  return useCallback<ReturnType<typeof useRouterNavigate>>(
    (to: To | number, options?: NavigateOptions) => {
      // `navigate(-1)` is history traversal, not a URL.
      if (typeof to === 'number') return navigate(to);
      return navigate(canonicalTo(to), options);
    },
    [navigate],
  );
}

export type { LinkProps, NavLinkProps, NavigateProps };
