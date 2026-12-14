import { isFairCoinHost } from './host';
import { DEFAULT_LOCALE, type Locale } from './i18n/types';
import { fallbackDictionary as en, loadLocaleDictionary } from './i18n/dictionaries';
import {
  ACCOUNT_DELETION_PAGE,
  CHILD_SAFETY_PAGE,
  LEGAL_DOCUMENTS,
  TRANSPARENCY_DOCUMENTS,
} from './transparency';
import type MiniSearch from 'minisearch';
import { buildDocsHref, getIndex } from '../content/docs-loader';
import { categoryLabels, categoryOrder } from '../components/docs/docsTypes';
import { isIndexablePost, type NewsroomPost } from './newsroom-source';
import type { SyncedIndex, SyncedPackage } from '../../scripts/types';

/**
 * Site-wide search engine, shared by the navbar search.
 *
 * - **Production**: Pagefind (`/pagefind/pagefind.js`, emitted by the
 *   `run-pagefind` postbuild step) indexes *every* prerendered page — marketing
 *   pages and docs alike — so results already span the whole site.
 * - **Development**: there is no `dist/`, so we fall back to an in-memory
 *   MiniSearch index built from the synced docs index plus a curated list of
 *   top-level marketing pages.
 */

export interface SearchResult {
  id: string;
  url: string;
  title: string;
  /** Group key — a docs category (`sdk`, `app`, …) or `pages` for the site. */
  group: string;
  /** Shown under the title: the package name, or "Oxy" for marketing pages. */
  subtitle: string;
  snippet?: string;
  /** Optional presentation hint for richer result rows (apps, people, etc.). */
  kind?: 'app' | 'user' | 'page' | 'doc';
  icon?: string;
  avatar?: string;
}

// Dedicated product landings win over the generic app detail route. Products
// without a local landing intentionally fall back to `/apps/:productId`.
const APP_SEARCH_DESTINATIONS: Readonly<Record<string, string>> = {
  mention: '/mention',
  homiio: '/homiio',
  inbox: '/inbox',
  astro: '/astro',
  oxyos: '/os',
  codea: '/codea',
  tnp: '/tnp',
  peable: '/peable',
  mercaria: '/mercaria',
  faircoin: '/faircoin',
};

function appSearchDestination(productId: string): string {
  return APP_SEARCH_DESTINATIONS[productId] ?? `/apps/${productId}`;
}

// Apps, pages, people and newsroom are kept separate from documentation. The
// app group comes first so a product result reads like a launcher result.
const GROUP_ORDER: string[] = ['apps', 'pages', 'users', 'blog', ...categoryOrder];

export const GROUP_LABELS: Record<string, string> = {
  apps: 'Apps',
  pages: 'Pages',
  users: 'People',
  blog: 'Newsroom',
  ...categoryLabels,
};

interface PagefindResult {
  id: string;
  data: () => Promise<{
    url: string;
    excerpt: string;
    meta: { title: string; route?: string };
    filters: Record<string, string[]>;
  }>;
}

interface PagefindAPI {
  search: (query: string) => Promise<{ results: PagefindResult[] }>;
}

/* ----------------- MiniSearch (dev-mode fallback) ----------------- */

/**
 * Top-level marketing pages seeded into the dev index. Production relies on
 * Pagefind (full coverage), so this only needs the primary destinations to keep
 * local search useful beyond docs.
 */
const SITE_PAGES: Array<{ url: string; title: string; group?: string }> = [
  { url: '/', title: 'Home' },
  { url: '/apps', title: 'Technologies', group: 'apps' },
  { url: '/mention', title: 'Mention', group: 'apps' },
  { url: '/homiio', title: 'Homiio', group: 'apps' },
  { url: appSearchDestination('mercaria'), title: 'Mercaria', group: 'apps' },
  { url: appSearchDestination('faircoin'), title: 'FairCoin', group: 'apps' },
  { url: '/faircoin/participate/', title: en.faircoinParticipation.participateTitle },
  { url: '/faircoin/pilot/', title: en.faircoinParticipation.pilotTitle },
  { url: '/inbox', title: 'Inbosh', group: 'apps' },
  { url: '/astro', title: 'Astro', group: 'apps' },
  { url: '/os', title: 'OxyOS', group: 'apps' },
  { url: appSearchDestination('allo'), title: 'Allo', group: 'apps' },
  { url: '/codea', title: 'Codea', group: 'apps' },
  { url: '/tnp', title: 'TNP', group: 'apps' },
  { url: '/peable', title: 'Peable', group: 'apps' },
  { url: '/one/', title: 'Oxy One' },
  { url: '/pricing/', title: 'Pricing' },
  { url: '/store/', title: 'The Oxy Store' },
  { url: '/developers/docs', title: 'Developer docs' },
  { url: '/company', title: 'Company' },
  { url: '/company/team', title: 'Team' },
  { url: '/company/careers', title: 'Careers' },
  { url: '/transparency/', title: 'Transparency Center' },
  { url: '/transparency/legal/', title: 'Legal documents' },
  ...TRANSPARENCY_DOCUMENTS.map(({ path, title }) => ({ url: `${path}/`, title })),
  ...LEGAL_DOCUMENTS.map(({ slug, title }) => ({ url: `/transparency/legal/${slug}/`, title })),
  { url: `${CHILD_SAFETY_PAGE.path}/`, title: CHILD_SAFETY_PAGE.title },
  { url: `${ACCOUNT_DELETION_PAGE.path}/`, title: ACCOUNT_DELETION_PAGE.title },
  { url: '/academy', title: 'Academy' },
  { url: '/newsroom', title: 'Newsroom' },
  { url: '/partners', title: 'Partners' },
  { url: '/referrals', title: 'Referrals' },
  { url: '/status', title: 'Status' },
];

interface IndexDoc {
  id: string;
  title: string;
  subtitle: string;
  group: string;
  url: string;
  body: string;
}

function buildSearchDocuments(index: SyncedIndex): IndexDoc[] {
  const documents: IndexDoc[] = [];
  for (const page of SITE_PAGES) {
    documents.push({
      id: page.url,
      title: page.title,
      subtitle: 'Oxy',
      group: page.group ?? 'pages',
      url: page.url,
      body: page.title,
    });
  }
  for (const pkg of index.packages) {
    for (const ver of pkg.versions) {
      // Only the latest (or working-tree) version is searchable — keeps the
      // index small and avoids old-version duplicates.
      if (ver.version !== pkg.latestVersion) continue;
      for (const page of ver.pages) {
        // The versioned URL is the canonical one (`DocsPage` canonicalises to
        // it), and the only one with a prerendered document. Surfacing the
        // no-version form sent every search click through a page that points
        // its canonical somewhere else.
        const url = buildDocsHref(pkg, pkg.latestVersion, page.slug);
        documents.push({
          id: url,
          title: page.title,
          subtitle: pkg.displayName,
          group: pkg.category,
          url,
          body: page.description ?? page.title,
        });
      }
    }
  }
  return documents;
}

/**
 * Dev-only: fetch published blog posts so local search covers the newsroom too
 * (production indexes them through Pagefind). Best-effort — returns [] if the
 * API is unavailable, so search never breaks on a missing backend.
 */
async function fetchNewsroomDocuments(): Promise<IndexDoc[]> {
  try {
    const res = await fetch('/api/newsroom?limit=500');
    if (!res.ok) return [];
    const data = (await res.json()) as { posts?: NewsroomPost[] };
    return (data.posts ?? []).filter(isIndexablePost).map((p) => ({
      id: `/newsroom/${p.slug}`,
      title: p.title,
      subtitle: 'Newsroom',
      group: 'blog',
      url: `/newsroom/${p.slug}`,
      body: p.description ?? p.resume ?? p.title,
    }));
  } catch {
    return [];
  }
}

let miniSearch: MiniSearch | null = null;

// MiniSearch (~18 KB gzip) only powers the dev fallback, so load it dynamically:
// it stays out of the eager bundle that ships the navbar on every page.
async function getMiniSearch(): Promise<MiniSearch> {
  if (!miniSearch) {
    const { default: MiniSearch } = await import('minisearch');
    const ms = new MiniSearch<IndexDoc>({
      fields: ['title', 'body', 'subtitle'],
      storeFields: ['title', 'subtitle', 'group', 'url', 'body'],
      searchOptions: { boost: { title: 3, subtitle: 1.5 }, fuzzy: 0.2, prefix: true },
    });
    ms.addAll(buildSearchDocuments(getIndex()));
    ms.addAll(await fetchNewsroomDocuments());
    miniSearch = ms;
  }
  return miniSearch;
}

async function searchDev(query: string): Promise<SearchResult[]> {
  const ms = await getMiniSearch();
  return ms
    .search(query)
    .slice(0, 20)
    .map((m) => {
      const s = m as unknown as {
        id: string;
        url: string;
        title: string;
        subtitle: string;
        group: string;
        body: string;
      };
      return {
        id: s.id,
        url: s.url,
        title: s.title,
        group: s.group,
        subtitle: s.subtitle,
        snippet: s.body,
        kind:
          s.group === 'apps'
            ? 'app'
            : s.group === 'users'
              ? 'user'
              : s.group === 'pages'
                ? 'page'
                : 'doc',
      };
    });
}

/* --------------------- Pagefind (production) ---------------------- */

let pagefindPromise: Promise<PagefindAPI | null> | null = null;

async function loadPagefind(): Promise<PagefindAPI | null> {
  if (pagefindPromise) return pagefindPromise;
  pagefindPromise = (async () => {
    if (typeof window === 'undefined') return null;
    try {
      const url = `${window.location.origin}/pagefind/pagefind.js`;
      return (await import(/* @vite-ignore */ url)) as PagefindAPI;
    } catch {
      return null;
    }
  })();
  return pagefindPromise;
}

async function searchProd(query: string): Promise<SearchResult[] | null> {
  const pagefind = await loadPagefind();
  if (!pagefind) return null;
  const { results } = await pagefind.search(query);
  const packages = getIndex().packages;
  const top = results.slice(0, 20);
  // Each `r.data()` is an independent fragment fetch — load them in parallel.
  const datas = await Promise.all(top.map((r) => r.data()));
  return top.map((r, i) => {
    const data = datas[i];
    // Content stubs declare their real SPA route in pagefind metadata
    // (`route`); prerendered pages fall back to their own file URL.
    const url = data.meta.route ?? (data.url.replace(/\.html$/, '').replace(/\/index$/, '') || '/');
    const { group, subtitle } = classifyResult(url, packages);
    return { id: r.id, url, title: data.meta.title ?? url, group, subtitle, snippet: data.excerpt };
  });
}

/** Map a result URL to its display group + subtitle (docs package, blog, …). */
function classifyResult(
  url: string,
  packages: SyncedPackage[],
): { group: string; subtitle: string } {
  const normalizedUrl = url.replace(/\/$/, '') || '/';
  const docPkg = packages.find((p) => url.includes(`/developers/docs/${p.shortName}`));
  if (docPkg) return { group: docPkg.category, subtitle: docPkg.displayName };
  if (url.startsWith('/u/')) return { group: 'users', subtitle: 'Profile' };
  if (url.startsWith('/newsroom')) return { group: 'blog', subtitle: 'Newsroom' };
  if (
    normalizedUrl === '/apps' ||
    normalizedUrl.startsWith('/apps/') ||
    Object.values(APP_SEARCH_DESTINATIONS).includes(normalizedUrl)
  ) {
    return { group: 'apps', subtitle: 'Oxy app' };
  }
  if (url.startsWith('/academy')) return { group: 'pages', subtitle: 'Academy' };
  if (url.startsWith('/help')) return { group: 'pages', subtitle: 'Help' };
  return { group: 'pages', subtitle: 'Oxy' };
}

/* ----------------------------- API ------------------------------- */

/** Search the whole site. Uses Pagefind in production, MiniSearch in dev. */
export async function searchSite(
  query: string,
  locale: Locale = DEFAULT_LOCALE,
): Promise<SearchResult[]> {
  if (!query.trim()) return [];
  // The apex is a separate public surface. Do not query Oxy's docs, newsroom
  // or user directory and then present links to pages this host cannot mount.
  if (isFairCoinHost()) {
    const dictionary = await loadLocaleDictionary(locale);
    return searchFaircoinPages(query, dictionary.faircoinParticipation, locale);
  }
  const prod = await searchProd(query);
  return prod !== null ? prod : searchDev(query);
}

/** A small, public editorial index; never reads applications or operational data. */
export function searchFaircoinPages(
  query: string,
  copy: typeof en.faircoinParticipation,
  locale: Locale = DEFAULT_LOCALE,
): SearchResult[] {
  const pages = [
    { url: '/', title: 'FairCoin', snippet: copy.body },
    { url: '/participate/', title: copy.participateTitle, snippet: `${copy.propose} ${copy.body}` },
    {
      url: '/pilot/',
      title: copy.pilotTitle,
      snippet: `${copy.how} ${copy.state} ${copy.matchBody} ${copy.agreeBody} ${copy.reviewBody}`,
    },
    { url: '/wallet/', title: 'FAIRWallet', snippet: '' },
    { url: '/buy/', title: 'Buy FairCoin', snippet: '' },
    { url: '/bridge/', title: 'WFAIR bridge', snippet: '' },
    { url: '/unwrap/', title: 'Redeem WFAIR', snippet: '' },
  ];
  const terms = query.trim().toLocaleLowerCase(locale).split(/\s+/);
  return pages
    .filter((page) =>
      terms.every((term) =>
        `${page.title} ${page.snippet}`.toLocaleLowerCase(locale).includes(term),
      ),
    )
    .map((page) => ({
      ...page,
      id: page.url,
      url: `${locale === DEFAULT_LOCALE ? '' : `/${locale}`}${page.url}`,
      group: 'pages',
      subtitle: 'FairCoin',
      kind: 'page',
    }));
}

/**
 * Group flat results by section. `priority` groups are surfaced first (current-
 * section context), then the rest follow the canonical order.
 */
export function groupResults(
  results: SearchResult[],
  priority: string[] = [],
): Array<{ group: string; items: SearchResult[] }> {
  const groups = new Map<string, SearchResult[]>();
  for (const r of results) {
    const list = groups.get(r.group) ?? [];
    list.push(r);
    groups.set(r.group, list);
  }
  const order = [
    ...priority,
    ...GROUP_ORDER.filter((g) => !priority.includes(g)),
    ...[...groups.keys()].filter((g) => !priority.includes(g) && !GROUP_ORDER.includes(g)),
  ];
  return order.filter((g) => groups.has(g)).map((g) => ({ group: g, items: groups.get(g) ?? [] }));
}

/**
 * Which result groups to surface first given the page the user is on — so a
 * search from the docs prioritizes docs, from the newsroom prioritizes blog
 * posts, and so on. Returns [] (no reordering) elsewhere.
 */
export function searchContextGroups(pathname: string): string[] {
  if (pathname.startsWith('/developers/docs')) return [...categoryOrder];
  if (pathname.startsWith('/newsroom')) return ['blog'];
  if (pathname.startsWith('/help') || pathname.startsWith('/academy')) return ['pages'];
  return [];
}
