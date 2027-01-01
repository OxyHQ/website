/**
 * The pure string steps that turn the app shell into a prerendered document.
 *
 * Shared by the build (`scripts/prerender.ts`) and by the Pages edge renderer
 * for Newsroom posts (`src/ssr/newsroomEdge.tsx`), which runs in a Worker: no
 * Node built-ins, no file reads. Anything that needs the file system stays in
 * `prerender.ts` and hands the result in.
 */
import { navTextFrom } from '../src/data/navCopy';
import { PRODUCT_SITES } from '../src/data/productSites';
import { canonicalHref } from '../src/lib/canonicalPath';
import { localizeHref } from '../src/lib/localizedLinks';
import { DEFAULT_LOCALE, isRtlLocale, type Locale } from '../src/lib/i18n/types';
import type { Translations } from '../src/lib/i18n/locales/en';
import type { AppColorName } from '@oxy.so/bloom/color-presets';
import { escapeHtml } from './escape-html';

/**
 * Tag-level regex set for the head fragments we override. Static tags
 * outside this set (favicon, manifest, preconnects, host-meta and
 * theme-fouc inline scripts, structured data) stay in place — they're shared across
 * every page and don't depend on the route.
 */
const STRIP_PATTERNS: ReadonlyArray<RegExp> = [
  /<title[^>]*>[\s\S]*?<\/title>\s*/gi,
  /<meta\b[^>]*\sname=["']description["'][^>]*>\s*/gi,
  /<meta\b[^>]*\sproperty=["']og:[^"']*["'][^>]*>\s*/gi,
  /<meta\b[^>]*\sname=["']twitter:[^"']*["'][^>]*>\s*/gi,
  /<link\b[^>]*\srel=["']canonical["'][^>]*>\s*/gi,
  /<link\b[^>]*\srel=["']alternate["'][^>]*hreflang=[^>]*>\s*/gi,
  /<meta\b[^>]*\sproperty=["']article:[^"']*["'][^>]*>\s*/gi,
  /<meta\b[^>]*\sname=["']robots["'][^>]*>\s*/gi,
];

export function stripExistingMeta(shell: string): string {
  let out = shell;
  for (const pattern of STRIP_PATTERNS) out = out.replace(pattern, '');
  return out;
}

/**
 * Localize the shell's `<html lang dir>` for a locale mirror.
 *
 * `<SEO>` sets these via helmet's `htmlAttributes`, but the prerender only
 * splices `<title>/<meta>/<link>` into the static shell — attributes on the
 * `<html>` element itself are not part of that fragment. Without this a
 * prerendered `/es/...` page ships `lang="en"`, which is what crawlers and
 * screen readers read before hydration.
 */
export function applyHtmlLang(shell: string, locale: Locale): string {
  const dir = isRtlLocale(locale) ? 'rtl' : 'ltr';
  return shell.replace(/<html\b[^>]*>/i, (tag) =>
    tag
      .replace(/\slang=(["'])[^"']*\1/i, ` lang="${locale}"`)
      .replace(/\sdir=(["'])[^"']*\1/i, ` dir="${dir}"`),
  );
}

/**
 * How much prose one document may carry.
 *
 * The generated API references are the reason there is a limit at all: one
 * typedoc class page is 200 kB of markdown and renders to nearly a megabyte of
 * HTML, which is a disproportionate thing to send ahead of a bundle that will
 * replace it. The cut is on a blank line so it never lands mid-sentence.
 */
export const MAX_PROSE_CHARS = 40_000;

/** The prose a document may carry, and whether it had to be cut to fit. */
export function limitProse(markdown: string): { text: string; capped: boolean } {
  if (markdown.length <= MAX_PROSE_CHARS) return { text: markdown, capped: false };
  const head = markdown.slice(0, MAX_PROSE_CHARS);
  const boundary = head.lastIndexOf('\n\n');
  return { text: boundary > MAX_PROSE_CHARS / 2 ? head.slice(0, boundary) : head, capped: true };
}

/** A different layout is useful without JS, but must never double as a loading screen. */
export function withStaticFallback(view: string, surface = 'bg-background'): string {
  return (
    `<div data-site-opening aria-hidden="true" class="${escapeHtml(surface)}"></div>` +
    `<div data-site-fallback>${view}</div>`
  );
}

/**
 * Put a route's content inside `#root`. `src/main.tsx` lifts the wrapper out
 * beside the root before React mounts, so the reader keeps it until the route
 * has painted.
 */
export function injectFirstPaint(
  shell: string,
  view: string,
  bootstrap = '',
  isHome = false,
  newsroomTheme?: AppColorName,
): string {
  const root = '<div id="root"></div>';
  const idx = shell.indexOf(root);
  if (idx < 0) throw new Error('[prerender] shell missing an empty #root container');
  const theme = newsroomTheme ? ` data-newsroom-first-paint-theme="${newsroomTheme}"` : '';
  // The home marker is also what `HomeHero` and the FairCoin edge rewrite read.
  const kind = isHome ? 'home" data-home-first-paint="' : 'page';
  const firstPaint = view ? `<div data-site-first-paint="${kind}"${theme}>${view}</div>` : '';
  return `${shell.slice(0, idx)}<div id="root">${firstPaint}</div>${bootstrap}${shell.slice(idx + root.length)}`;
}

/** A link of the first-paint chrome, in the language of the document it is written into. */
const inLocale = (href: string, locale: Locale) =>
  localizeHref(canonicalHref(href)!, locale === DEFAULT_LOCALE ? null : locale);

export function firstPaintHeader(
  copy: Translations,
  logo = '<img src="/logo-mark.svg" width="28" height="28" alt="">',
  locale: Locale = DEFAULT_LOCALE,
): string {
  const links = (
    [
      ['About', '/company'],
      ['Platform', '/apps'],
      ['AI', '/ai'],
      ['Resources', '/developers'],
      ['Newsroom', '/newsroom'],
    ] as const
  )
    .map(
      ([label, to]) =>
        `<li><a href="${inLocale(to, locale)}">${escapeHtml(navTextFrom(copy.nav, label))}</a></li>`,
    )
    .join('');
  return `<div class="site-announcement"><div class="first-paint-banner text-primary-foreground"><a class="text-body-sm" href="${inLocale('/bloom/', locale)}">${escapeHtml(copy.navbar.bannerDefault)} <span aria-hidden="true">→</span></a></div></div>
    <header class="first-paint-header">
      <nav class="container relative flex min-h-12 items-center">
        <a class="first-paint-brand grid size-10 shrink-0 place-content-center" href="${inLocale('/', locale)}" aria-label="${escapeHtml(copy.navbar.homepage)}">${logo}</a>
        <ul class="first-paint-nav hidden items-center gap-1 lg:flex">${links}</ul>
      </nav>
    </header>`;
}

/**
 * The footer's product links, for the documents whose static view is prose and
 * not the page's component tree (which carries the whole footer).
 */
export function firstPaintFooter(copy: Translations, locale: Locale = DEFAULT_LOCALE): string {
  const links = PRODUCT_SITES.map(
    ({ name, url }) => `<li><a href="${inLocale(url, locale)}">${escapeHtml(name)}</a></li>`,
  ).join('');
  return `<footer class="container py-10 text-sm text-muted-foreground"><h2 class="pb-2 font-medium text-primary-text">${escapeHtml(copy.footer.columns.products)}</h2><ul class="flex flex-wrap gap-x-4 gap-y-2">${links}</ul></footer>`;
}

/**
 * Mark every spliced tag `data-static-seo`. The app renders its own `<title>`,
 * OG and Twitter tags once React mounts, and it drops the marked ones at boot
 * — without the marker a prerendered page serves two of each to any crawler
 * that runs JavaScript.
 */
export function markStaticSeo(headHtml: string): string {
  return headHtml.replace(/<(title|meta|link|script)\b/gi, '<$1 data-static-seo');
}

/** `assets` stay for the life of the document; only the SEO tags are replaced. */
export function injectHead(shell: string, headHtml: string, assets = ''): string {
  const idx = shell.indexOf('</head>');
  if (idx < 0) throw new Error('[prerender] shell missing </head>');
  const head = [markStaticSeo(headHtml), assets].filter(Boolean).join('\n    ');
  return `${shell.slice(0, idx)}    ${head}\n  ${shell.slice(idx)}`;
}

/**
 * The shell for every document the build cannot know in advance: the home
 * page's identity stripped, a neutral title. It is `app-shell.html`, and also
 * what a Newsroom post is rendered onto, at the edge and in the build alike.
 */
export function appShellDocument(shell: string): string {
  return injectHead(
    stripExistingMeta(shell),
    [
      '<title>Oxy</title>',
      '<meta name="description" content="Oxy, an ecosystem of ethical technology.">',
    ].join('\n    '),
  );
}
