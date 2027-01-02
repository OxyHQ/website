import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from './i18n/types';
import { hasLocalizedVariants } from './localizedRoute';
import { withDocumentTrailingSlash } from './seoUrl';

/**
 * Paths the SPA must answer itself, because no document for them exists in the
 * build.
 *
 * These used to be `200` rewrites in `_redirects`, and that was wrong in a way
 * only production showed: **a rewrite rule in `_redirects` is matched before
 * the static asset**, so `/newsroom/*  /app-shell.html  200` shadowed all 15
 * prerendered Newsroom documents, `/developers/docs/*` shadowed 2,087, and
 * Pages then answered each one with a 308 to `/app-shell` (its own `.html`
 * stripping applied to the rewrite target). The bare `/*` catch-all is the one
 * rule Pages skips when an asset matches — which is exactly why the SPA idiom
 * works, and why it is the only splat left in that file.
 *
 * So the fallback moved to `functions/_middleware.ts`, which sees the 404 the
 * catch-all produced and upgrades it. A document always wins now, because the
 * middleware only ever looks at requests that found none.
 */
const SPA_FALLBACK_PATTERNS: readonly RegExp[] = [
  // Signed-in and per-user surfaces, deliberately never prerendered.
  /^\/admin(?:\/.*)?$/,
  /^\/dashboard$/,
  /^\/settings$/,
  /^\/u\/[^/]+(?:\/(?:followers|following))?$/,
  /^\/referrals\/dashboard$/,
  // CMS- and GitHub-driven content, which can be published between deploys.
  /^\/newsroom\/[^/]+$/,
  // The admin-only preview of a post that may not be public. The document is the
  // shell, never content: the post is fetched with the admin's own session.
  /^\/newsroom\/preview\/[^/]+$/,
  /^\/company\/careers\/[^/]+$/,
  /^\/apps\/[^/]+$/,
  /^\/features\/[^/]+\/[^/]+\/[^/]+$/,
  // Status incident history, paginated by month — new pages exist between
  // deploys, so it can't be prerendered like /status itself.
  /^\/status\/history\/[^/]+$/,
  // Public model pages. The build writes a document for every entry in the
  // catalogue snapshot, but the catalogue is published by the Oxy control plane
  // and can gain a model between deploys — the same shape as a newsroom post.
  // While the snapshot is empty this is the only thing making the route family
  // resolve, which is what `scripts/routing-contract.test.ts` checks.
  /^\/ai\/models\/[^/]+\/[^/]+$/,
  // Client-only docs surfaces: the Bloom playground, colour system and the
  // `_demo` isolation route have no document by design.
  /^\/developers\/docs\/api(?:\/[^/]+)?$/,
  /^\/developers\/docs\/bloom\/(?:[^/]+\/)?(?:playground|color-system)$/,
  /^\/developers\/docs\/bloom\/_demo(?:\/[^/]+)?$/,
  // The FairCoin dApp needs a wallet to mean anything. On fairco.in these are
  // mounted at the apex, so both shapes have to resolve.
  /^(?:\/faircoin)?\/(?:buy|unwrap|redeem|bridge(?:\/deposit)?|wallet)$/,
];

/** Locale prefixes are stripped before matching, so `/es/u/nate` resolves too. */
const LOCALE_PREFIX = /^\/[a-z]{2}(?=\/)/;

/** True when the SPA, not a document, is the right answer for `pathname`. */
export function isSpaFallbackPath(pathname: string): boolean {
  const trimmed = pathname.replace(/\/+$/, '') || '/';
  const bare = trimmed.replace(LOCALE_PREFIX, '') || '/';
  return SPA_FALLBACK_PATTERNS.some((p) => p.test(trimmed) || p.test(bare));
}

/**
 * A locale-readiness outage must not hide an existing translation or turn an
 * arbitrary localized typo into a 200. The edge probes this default-locale
 * document before falling back to the SPA, and only after the requested asset
 * returned 404. English-only collections are never candidates.
 */
export function localizedFallbackDocument(pathname: string): string | null {
  const [code, ...segments] = pathname.split('/').filter(Boolean);
  if (code === DEFAULT_LOCALE || !SUPPORTED_LOCALES.some((locale) => locale === code)) return null;
  const bare = `/${segments.join('/')}`;
  return hasLocalizedVariants(bare, code) ? withDocumentTrailingSlash(bare) : null;
}

export { SPA_FALLBACK_PATTERNS };
