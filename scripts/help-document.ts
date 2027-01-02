/**
 * One CMS help article as a complete prerendered document.
 *
 * Two callers, one function, as for a Newsroom post (`newsroom-document.ts`): the
 * build writes `dist/help/<slug>/index.html` and its locale mirrors with it, and
 * the Pages edge middleware calls it for an article published after the deploy,
 * so an article the build never saw is served the same document one it did see
 * is: title, description, Open Graph, canonical, hreflang, article JSON-LD, the
 * article's text and the address of the people who can help.
 *
 * Pure strings in and out, nothing from the file system: this runs in a Worker.
 */
import type { Locale } from '../src/lib/i18n/types';
import { DEFAULT_LOCALE } from '../src/lib/i18n/types';
import type { Translations } from '../src/lib/i18n/locales/en';
import type { SeoData } from '../src/lib/seo';
import { SUPPORT_EMAIL } from '../src/lib/support';
import type { SEOLocaleSeed, SEORenderInput, SEORenderOptions } from '../src/ssr/renderSeo';
import { escapeHtml } from './escape-html';
import {
  HELP_PRERENDER_MARKER,
  renderHelpBootstrapTemplate,
  type HelpArticleRoute,
} from './help-prerender';
import {
  applyHtmlLang,
  firstPaintFooter,
  firstPaintHeader,
  injectFirstPaint,
  injectHead,
  limitProse,
  stripExistingMeta,
  withStaticFallback,
} from './prerender-document';

export interface HelpRenderers {
  renderSEO: (
    input: SEORenderInput,
    seoData: SeoData | null,
    options?: SEORenderOptions,
  ) => { head: string };
  renderMarkdownBody: (markdown: string, locale?: Locale) => string;
  renderStructuredData: (data: Record<string, unknown>) => string;
}

export interface HelpDocumentInput {
  /** `app-shell.html`: the bundle with the home page's identity stripped. */
  appShell: string;
  route: HelpArticleRoute;
  /** Absent for the default locale, which lives at the bare path. */
  locale?: Locale;
  /** The dictionary of `locale`, for the first-paint header, footer and contact block. */
  copy: Translations;
  /** `GET /api/locales`: what `<SEO>` reads to decide the hreflang set. */
  localeSeed: SEOLocaleSeed[];
  /** The CMS SEO entry for the article's path, or null when there is none. */
  seoData: SeoData | null;
  renderers: HelpRenderers;
}

/** The article's own text, and the way to reach a person, for a visit without the app. */
function renderHelpBody(
  route: HelpArticleRoute,
  copy: Translations,
  prose: string,
  locale: Locale,
  renderMarkdownBody: HelpRenderers['renderMarkdownBody'],
): string {
  const { heading, standfirst } = route.body;
  return `<main><article class="mx-auto w-full max-w-[46rem] px-4 py-16">
    <h1 class="text-heading-responsive-lg text-text">${escapeHtml(heading)}</h1>
    ${standfirst ? `<p class="mt-6 text-lg text-text">${escapeHtml(standfirst)}</p>` : ''}
    <div class="mt-10">${renderMarkdownBody(prose.replace(/^\s*# .*\n/, ''), locale)}</div>
    <aside class="mt-16 border-t border-border pt-8" data-help-contact>
      <p>${escapeHtml(copy.help.contactCta)}</p>
      <p class="mt-3"><a href="mailto:${SUPPORT_EMAIL}" dir="ltr" data-support-email class="font-medium underline underline-offset-4">${SUPPORT_EMAIL}</a></p>
    </aside>
  </article></main>`;
}

export function renderHelpArticleDocument(input: HelpDocumentInput): {
  html: string;
  /** True when the article was longer than a document may carry and was cut. */
  capped: boolean;
} {
  const { appShell, route, locale, copy, localeSeed, seoData, renderers } = input;
  const { head } = renderers.renderSEO(route.seo, seoData, { locale, locales: localeSeed });
  const language = locale ?? DEFAULT_LOCALE;
  const localized = locale ? applyHtmlLang(appShell, locale) : appShell;
  const prose = limitProse(route.body.markdown);
  const firstPaint = withStaticFallback(
    firstPaintHeader(copy, undefined, language) +
      renderHelpBody(route, copy, prose.text, language, renderers.renderMarkdownBody) +
      firstPaintFooter(copy, language),
    'help-theme bg-background',
  );
  const bootstrap = renderHelpBootstrapTemplate(route.article, language);
  const stripped = stripExistingMeta(injectFirstPaint(localized, firstPaint, bootstrap));
  const html = injectHead(
    stripped,
    [head, renderers.renderStructuredData(route.structuredData), HELP_PRERENDER_MARKER]
      .filter(Boolean)
      .join('\n    '),
  );
  return { html, capped: prose.capped };
}
