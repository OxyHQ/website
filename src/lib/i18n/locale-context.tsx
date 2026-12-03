import {
  startTransition,
  use,
  useCallback,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useLocation } from 'react-router-dom';
import { useNavigate } from '../navigation';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../api/client';
import {
  DEFAULT_LOCALE,
  LOCALE_DISPLAY,
  SUPPORTED_LOCALES,
  isRtlLocale,
  type Locale,
  type LocaleDict,
  type LocaleNode,
  type TranslateFn,
  interpolate,
} from './types';
import { LocaleContext, type LocaleContextValue } from './context';
import { fallbackDictionary, getLoadedDictionary, loadLocaleDictionary } from './dictionaries';
import {
  coerceLocale,
  localeFromPath,
  persistLocale,
  resolveInitialLocale,
} from './locale-preference';

/* ──────────────────────────────────────────────
 * LocaleProvider
 *
 * Resolution order for the active locale:
 *   1. First URL path segment matches an enabled
 *      locale (`/es/pricing` → `'es'`). The CMS-
 *      driven `/locales` endpoint provides the
 *      enabled set; we fall back to the static
 *      `SUPPORTED_LOCALES` list while it loads
 *      so a deep-link refresh never flashes the
 *      English copy on a non-default route.
 *   2. The persisted preference from `localStorage`
 *      (key `OXY_LOCALE_STORAGE_KEY`).
 *   3. `navigator.language`, normalized to a
 *      supported locale.
 *   4. `DEFAULT_LOCALE` (`'en'`).
 *
 * `setLocale` rewrites the current pathname to
 * carry the new locale prefix (or strips it when
 * the user returns to the default locale).
 * ──────────────────────────────────────────── */

/** Resolve a dotted key against the locale dictionary. */
function lookup(dict: LocaleDict | undefined, key: string): string | undefined {
  if (!dict) return undefined;
  const parts = key.split('.');
  let node: LocaleNode | LocaleNode[] | undefined = dict;
  for (const part of parts) {
    if (Array.isArray(node)) {
      const idx = Number.parseInt(part, 10);
      if (!Number.isInteger(idx)) return undefined;
      node = node[idx];
    } else if (node && typeof node === 'object') {
      node = (node as Record<string, LocaleNode | LocaleNode[]>)[part];
    } else {
      return undefined;
    }
  }
  return typeof node === 'string' ? node : undefined;
}

interface ApiLocale {
  code: string;
  name: string;
  nativeName: string;
  isDefault: boolean;
  /** Translation docs for this locale. Always 0 for the default locale. */
  translationCount: number;
  /**
   * Whether this locale's `/<code>/…` URLs should be advertised and prerendered.
   * Computed server-side from the same helper the sitemap uses, so the runtime
   * hreflang block and the sitemap can never advertise different locale sets.
   * Always `false` for the default locale, which lives at the bare path.
   */
  translationReady: boolean;
}

interface LocaleProviderProps {
  children: ReactNode;
}

export function LocaleProvider({ children }: LocaleProviderProps) {
  const navigate = useNavigate();
  const location = useLocation();

  // Fetch the CMS-managed locale list. While loading, we use the static
  // `SUPPORTED_LOCALES` so a deep-linked path with a locale prefix never
  // 404s on first paint.
  const { data: apiLocales } = useQuery<ApiLocale[]>({
    queryKey: ['public-locales'],
    queryFn: () => apiFetch<ApiLocale[]>('/locales'),
    staleTime: 300_000,
    retry: 1,
  });

  const enabledLocales: Locale[] = useMemo(() => {
    if (!apiLocales || apiLocales.length === 0) {
      return [...SUPPORTED_LOCALES];
    }
    const coerced: Locale[] = [];
    for (const entry of apiLocales) {
      const code = coerceLocale(entry.code);
      if (code && !coerced.includes(code)) coerced.push(code);
    }
    return coerced.length > 0 ? coerced : [...SUPPORTED_LOCALES];
  }, [apiLocales]);

  const defaultLocale: Locale = useMemo(() => {
    const fromApi = apiLocales?.find((l) => l.isDefault)?.code;
    return coerceLocale(fromApi) ?? DEFAULT_LOCALE;
  }, [apiLocales]);

  const detectedFromPath = localeFromPath(location.pathname, enabledLocales);
  const [memoryLocale, setMemoryLocale] = useState<Locale>(() =>
    resolveInitialLocale(location.pathname, enabledLocales),
  );

  const locale: Locale = detectedFromPath ?? memoryLocale;
  const isDefaultLocale = locale === defaultLocale;
  const isRtl = isRtlLocale(locale);

  // Reflect the active locale on the <html> tag for CSS/screen readers/
  // bidi behavior, in the same paint that commits the translated content.
  useLayoutEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (root.lang !== locale) root.lang = locale;
    const desiredDir = isRtl ? 'rtl' : 'ltr';
    if (root.dir !== desiredDir) root.dir = desiredDir;
  }, [locale, isRtl]);

  const setLocale = useCallback(
    (next: Locale) => {
      if (!SUPPORTED_LOCALES.includes(next)) return;
      persistLocale(next);
      void loadLocaleDictionary(next);

      // Strip the existing locale prefix from the URL before adding the new one.
      const segments = location.pathname.split('/').filter(Boolean);
      const head = segments[0];
      const isLocaleHead = head ? coerceLocale(head) !== null : false;
      const pathWithoutLocale = `/${(isLocaleHead ? segments.slice(1) : segments).join('/')}`;

      // Keyed on the static DEFAULT_LOCALE, NOT the CMS-configured
      // `defaultLocale`: `buildLocalizedUrl` in SEO.tsx (canonical, hreflang,
      // x-default), the route table in App.tsx, the prerender and the sitemap
      // all resolve the prefix from DEFAULT_LOCALE. Keying this on the CMS
      // value instead would make the picker navigate to a URL the canonical
      // tag disagrees with the moment the CMS default is anything but 'en'.
      const nextPath =
        next === DEFAULT_LOCALE
          ? pathWithoutLocale === '/'
            ? '/'
            : pathWithoutLocale
          : `/${next}${pathWithoutLocale === '/' ? '' : pathWithoutLocale}`;

      // Keep the current route readable if the next dictionary is still loading.
      startTransition(() => {
        setMemoryLocale(next);
        navigate(nextPath + location.search + location.hash);
      });
    },
    [navigate, location.pathname, location.search, location.hash],
  );

  const dictionary = getLoadedDictionary(locale) ?? use(loadLocaleDictionary(locale));
  const dict = dictionary as unknown as LocaleDict;

  const t = useCallback<TranslateFn>(
    (key, vars) => {
      const fromActive = lookup(dict, key);
      if (fromActive != null) return interpolate(fromActive, vars);
      const fromFallback = lookup(fallbackDictionary as unknown as LocaleDict, key);
      if (fromFallback != null) return interpolate(fromFallback, vars);
      return key;
    },
    [dict],
  );

  const localesForPicker = useMemo(
    () =>
      LOCALE_DISPLAY.filter((entry) => enabledLocales.includes(entry.code)).map((entry) => {
        const apiMatch = apiLocales?.find((l) => coerceLocale(l.code) === entry.code);
        return {
          code: entry.code,
          name: apiMatch?.name ?? entry.name,
          nativeName: apiMatch?.nativeName ?? entry.nativeName,
          isDefault: entry.code === defaultLocale,
          // Absent the API entry we cannot know a locale has translations, so
          // it stays un-advertised until the real answer arrives.
          translationCount: apiMatch?.translationCount ?? 0,
          translationReady: apiMatch?.translationReady ?? false,
        };
      }),
    [apiLocales, enabledLocales, defaultLocale],
  );

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      defaultLocale,
      isDefaultLocale,
      isRtl,
      locales: localesForPicker,
      setLocale,
      t,
    }),
    [locale, defaultLocale, isDefaultLocale, isRtl, localesForPicker, setLocale, t],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}
