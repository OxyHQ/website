/**
 * One Newsroom post as a complete prerendered document.
 *
 * Two callers, one function. The build writes `dist/newsroom/<slug>/index.html`
 * and its locale mirrors with it, and the Pages edge middleware calls it for a
 * post published after the deploy, so a post the build never saw is served the
 * same document a post it did see is: title, description, Open Graph, canonical,
 * hreflang, article JSON-LD, the bootstrap template and the article text.
 *
 * Pure strings in and out. The React renderers come in as arguments because
 * the build loads them from its SSR bundle and the edge from `dist-edge/`, and
 * nothing here may touch the file system: this runs inside a Worker.
 */
import type { Locale } from '../src/lib/i18n/types';
import type { Translations } from '../src/lib/i18n/locales/en';
import type { NewsroomPost } from '../src/data/newsroom';
import type { SeoData } from '../src/lib/seo';
import { brandConfig } from '../src/lib/seo';
import { newsroomThemeFor } from '../src/lib/newsroom-theme';
import type { SEOLocaleSeed, SEORenderInput, SEORenderOptions } from '../src/ssr/renderSeo';
import { NEWSROOM_PRERENDER_MARKER, renderNewsroomBootstrapTemplate } from './newsroom-prerender';
import { renderNewsroomFirstPaintTheme } from './newsroom-first-paint-theme';
import {
  applyHtmlLang,
  firstPaintFooter,
  firstPaintHeader,
  injectFirstPaint,
  injectHead,
  limitProse,
  stripExistingMeta,
} from './prerender-document';

/**
 * What the document needs of a route: what `buildNewsroomRoutes` makes of one
 * post, or the build's render job for it (a locale mirror whose article the API
 * did not serve has neither a body nor JSON-LD).
 */
export interface NewsroomRoute {
  seo: SEORenderInput;
  body?: { markdown: string; newsroomPost?: NewsroomPost };
  structuredData?: Record<string, unknown>;
}

export interface NewsroomRenderers {
  renderSEO: (
    input: SEORenderInput,
    seoData: SeoData | null,
    options?: SEORenderOptions,
  ) => { head: string };
  renderNewsroomBody: (post: NewsroomPost, markdown: string, locale?: Locale) => string;
  renderStructuredData: (data: Record<string, unknown>) => string;
}

export interface NewsroomDocumentInput {
  /** `app-shell.html`: the bundle with the home page's identity stripped. */
  appShell: string;
  route: NewsroomRoute;
  /** Absent for the default locale, which lives at the bare path. */
  locale?: Locale;
  /** The dictionary of `locale`, for the first-paint header and footer. */
  copy: Translations;
  /** `GET /api/locales`: what `<SEO>` reads to decide the hreflang set. */
  localeSeed: SEOLocaleSeed[];
  /** The CMS SEO entry for the post's path, or null when there is none. */
  seoData: SeoData | null;
  /** `newsroomFirstPaintLogo(public/logo-mark.svg)`. */
  logo: string;
  renderers: NewsroomRenderers;
}

export function renderNewsroomPostDocument(input: NewsroomDocumentInput): {
  html: string;
  /** True when the article was longer than a document may carry and was cut. */
  capped: boolean;
} {
  const { appShell, route, locale, copy, localeSeed, seoData, logo, renderers } = input;
  const { head } = renderers.renderSEO(route.seo, seoData, { locale, locales: localeSeed });
  const localized = locale ? applyHtmlLang(appShell, locale) : appShell;
  const post = route.body?.newsroomPost;
  const theme = post ? newsroomThemeFor(post) : undefined;
  const prose = route.body ? limitProse(route.body.markdown) : undefined;
  const firstPaint =
    route.body && post && prose
      ? firstPaintHeader(copy, theme ? logo : undefined, locale) +
        renderers.renderNewsroomBody(post, prose.text, locale) +
        firstPaintFooter(copy, locale)
      : '';
  const bootstrap = post ? renderNewsroomBootstrapTemplate(post, locale) : '';
  const stripped = stripExistingMeta(
    injectFirstPaint(localized, firstPaint, bootstrap, false, theme),
  );
  const structuredData = route.structuredData
    ? renderers.renderStructuredData(route.structuredData)
    : '';
  const feed = `<link rel="alternate" type="application/rss+xml" title="Oxy Newsroom" href="${brandConfig().origin}/newsroom.xml">`;
  const html = injectHead(
    stripped,
    [
      head,
      structuredData,
      NEWSROOM_PRERENDER_MARKER,
      feed,
      theme ? renderNewsroomFirstPaintTheme(theme) : '',
    ]
      .filter(Boolean)
      .join('\n    '),
  );
  return { html, capped: prose?.capped ?? false };
}
