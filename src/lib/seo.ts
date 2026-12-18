/**
 * SEO resolver — the single, framework-agnostic source of truth for turning a
 * (path, host) into page metadata. Pure data in, meta out: imported by the
 * client `<SEO>` component, the build-time prerender, and the Cloudflare edge
 * middleware, so all three resolve identically and nothing is hardcoded twice.
 *
 * The metadata itself is CMS-managed (`GET /api/seo`); this module only knows
 * how to *resolve* it, plus the fixed brand identities keyed by host.
 */

import { socialCoverPath } from '../data/appSocialImages';
import { withDocumentTrailingSlash } from './seoUrl';

export type SeoBrand = 'oxy' | 'faircoin';

export interface SeoMeta {
  title: string;
  description: string;
  /** Root-relative or absolute. Empty falls back to the brand default. */
  ogImage: string;
}

export interface BrandSeo {
  default: SeoMeta | null;
  routes: Record<string, SeoMeta>;
}

/** Shape of `GET /api/seo`. */
export type SeoData = Record<SeoBrand, BrandSeo>;

interface BrandIdentity {
  origin: string;
  siteName: string;
  /** Used when the CMS has no `ogImage` for the route or brand default. */
  fallbackOgImage: string;
  /**
   * Bootstrap title/description used only when the CMS has no entry at all
   * (API unseeded or unreachable). The CMS is the real source of truth; this is
   * a thin safety net so a brand never ships empty or wrong meta. No CRM, no
   * em-dashes.
   */
  fallbackTitle: string;
  fallbackDescription: string;
}

const BRANDS: Record<SeoBrand, BrandIdentity> = {
  oxy: {
    origin: 'https://oxy.so',
    siteName: 'Oxy',
    fallbackOgImage: socialCoverPath('oxy'),
    fallbackTitle: 'Oxy, an ecosystem of ethical technology',
    fallbackDescription:
      'Oxy, an ecosystem of ethical technology. Most of our code is source-available under the Breathe License 1.0. Mention, Allo, Inbosh, Codea, Oxy AI, OxyOS, Astro, TNP, FairCoin and Homiio.',
  },
  faircoin: {
    origin: 'https://fairco.in',
    siteName: 'FairCoin',
    fallbackOgImage: socialCoverPath('faircoin'),
    fallbackTitle: 'FairCoin (Fair Coin) — Ethical, Community-Run Digital Currency',
    fallbackDescription:
      'FairCoin (Fair Coin) is an ethical, community-run digital currency for everyday exchange and local economies. Explore the network and manage coins with FAIRWallet.',
  },
};

const FAIRCOIN_HOSTS: ReadonlySet<string> = new Set(['fairco.in', 'www.fairco.in']);

/**
 * Return the editorial part of a title before `<SEO>` adds the active brand.
 * Repeated suffixes are stripped defensively because both CMS route metadata
 * and content-specific meta-title fields may already contain one.
 */
export function normalizeSeoTitle(title: string, siteName: string): string {
  const original = title.trim();
  const suffix = ` | ${siteName}`;
  let normalized = original;

  while (normalized.toLowerCase().endsWith(suffix.toLowerCase())) {
    normalized = normalized.slice(0, -suffix.length).trimEnd();
  }

  return normalized || original;
}

/** Empty CMS fields are not editorial overrides. Localized pages own their
 * translated copy: the SEO endpoint currently stores only default-locale text. */
export function resolvePageSeoCopy(
  fallback: { title: string; description: string },
  cms: ResolvedSeo | null,
  useDefaultLocaleCopy: boolean,
): { title: string; description: string } {
  if (!cms?.matchedRoute || !useDefaultLocaleCopy) return fallback;
  return {
    title: cms.title.trim() || fallback.title,
    description: cms.description.trim() || fallback.description,
  };
}

/** The sites Oxy runs as brands of their own; each declares this node as its parent. */
const OXY_BRAND_ORIGINS = [
  'https://mention.org',
  'https://gemies.ai',
  'https://peable.to',
  'https://homiio.com',
  'https://inbo.sh',
  'https://nilo.so',
  'https://kaana.ai',
  'https://alia.onl',
  'https://mercaria.co',
  'https://syra.fm',
  'https://clarity.surf',
  'https://willo.sh',
];

/** The hub node every Oxy product refers to by `@id`. */
const OXY_ORGANIZATION = {
  '@type': 'Organization',
  '@id': 'https://oxy.so/#organization',
  name: 'Oxy',
  legalName: 'Oxy Platforms, Inc.',
  // Oxy Platforms and OxyHQ are current aliases; DumDarac and Kaana are former names.
  alternateName: ['Oxy Platforms', 'OxyHQ', 'DumDarac', 'Kaana'],
  // Describes the project, not the legal entity named in legalName.
  description: 'A project since 2012.',
  url: 'https://oxy.so/',
  logo: {
    '@type': 'ImageObject',
    url: 'https://oxy.so/images/oxy-logo-512.png',
    width: 512,
    height: 512,
  },
  sameAs: [
    'https://github.com/OxyHQ',
    'https://x.com/oxyhqinc',
    'https://x.com/oxyhqes',
    'https://www.linkedin.com/company/oxyhq/',
    'https://www.facebook.com/OxyHQ',
    'https://mention.org/@oxy',
  ],
  subOrganization: OXY_BRAND_ORIGINS.map((origin) => ({ '@id': `${origin}/#organization` })),
};

/** Shared by the prerender, React, and host rewriting at the edge. */
export function buildSiteIdentity(host?: string | null): Record<string, unknown> {
  const brand = brandForHost(host);
  const { origin, siteName } = BRANDS[brand];
  const url = `${origin}/`;
  const website = {
    '@type': 'WebSite',
    '@id': `${url}#website`,
    name: siteName,
    url,
    ...(brand === 'oxy' ? { publisher: { '@id': `${url}#organization` } } : {}),
    ...(brand === 'faircoin'
      ? {
          alternateName: ['Fair Coin'],
        }
      : {}),
  };
  // FairCoin is a community-run currency; do not invent a legal organization
  // or inherit Oxy's social accounts just because both hosts share a build.
  return {
    '@context': 'https://schema.org',
    '@graph': brand === 'oxy' ? [OXY_ORGANIZATION, website] : [website],
  };
}

/** Which brand a hostname belongs to. Defaults to Oxy off-browser / unknown hosts. */
export function brandForHost(host?: string | null): SeoBrand {
  return host && FAIRCOIN_HOSTS.has(host.toLowerCase()) ? 'faircoin' : 'oxy';
}

export interface ResolvedSeo {
  title: string;
  description: string;
  canonical: string;
  ogImage: string;
  siteName: string;
  brand: SeoBrand;
  /**
   * True when the CMS had an entry for this exact route, false when the result
   * came from the brand-wide `*` entry. A wildcard entry is a floor for routes
   * that carry no meta of their own; it must not overwrite what a page states
   * about itself.
   */
  matchedRoute: boolean;
}

/** Trailing-slash-normalize a path (`/a/` → `/a`, `/` stays `/`). */
function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.replace(/\/+$/, '');
  return pathname || '/';
}

function toAbsolute(origin: string, url: string): string {
  if (!url) return '';
  return /^https?:\/\//.test(url) ? url : origin + url;
}

/**
 * Resolve the SEO for `pathname` on the brand that owns `host`. Returns `null`
 * when the CMS has no entry and no brand default for that route — the caller
 * (a dynamic page like a blog post or docs page) then supplies its own meta.
 */
export function resolveSeo(
  data: SeoData | null,
  pathname: string,
  host?: string | null,
): ResolvedSeo | null {
  const brand = brandForHost(host);
  const identity = BRANDS[brand];
  const table = data?.[brand];
  const routeEntry = table?.routes[normalizePath(pathname)] ?? null;
  const entry = routeEntry ?? table?.default ?? null;
  if (!entry) return null;
  const ogImage = entry.ogImage || table?.default?.ogImage || identity.fallbackOgImage;
  return {
    title: entry.title,
    description: entry.description,
    canonical: identity.origin + withDocumentTrailingSlash(pathname),
    ogImage: toAbsolute(identity.origin, ogImage),
    siteName: identity.siteName,
    brand,
    matchedRoute: routeEntry !== null,
  };
}

/** Brand identity + origin for a host, with no CMS lookup. */
export function brandConfig(host?: string | null): {
  brand: SeoBrand;
  origin: string;
  siteName: string;
  /** Absolute URL of the brand's default OG image. */
  ogImage: string;
} {
  const brand = brandForHost(host);
  const identity = BRANDS[brand];
  return {
    brand,
    origin: identity.origin,
    siteName: identity.siteName,
    ogImage: identity.origin + identity.fallbackOgImage,
  };
}

/**
 * Resolve with a guaranteed result: the CMS entry when present, otherwise the
 * brand bootstrap meta. Used by the prerender and edge middleware, which must
 * always emit *some* correct, host-appropriate meta even before the CMS is
 * seeded or if the API is unreachable.
 */
export function resolveSeoOrDefault(
  data: SeoData | null,
  pathname: string,
  host?: string | null,
): ResolvedSeo {
  const fromCms = resolveSeo(data, pathname, host);
  if (fromCms) return fromCms;
  const brand = brandForHost(host);
  const identity = BRANDS[brand];
  return {
    title: identity.fallbackTitle,
    description: identity.fallbackDescription,
    canonical: identity.origin + withDocumentTrailingSlash(pathname),
    ogImage: identity.origin + identity.fallbackOgImage,
    siteName: identity.siteName,
    brand,
    matchedRoute: false,
  };
}
