/**
 * The Newsroom edge renderer: the one module `scripts/build-newsroom-edge.ts`
 * bundles for the Cloudflare Pages middleware.
 *
 * A Newsroom post published after a deploy has no document in `dist/`. The
 * middleware renders it here, with the same `<SEO>`, article components and
 * document builder the build uses (`scripts/newsroom-document.ts`), so the
 * edge and the build cannot describe the same post differently.
 *
 * This graph is deliberately small. It imports the SEO, article and i18n
 * modules and nothing that reaches the page tree: a Worker has a bundle limit
 * and a CPU budget, and loses a startup to every module it carries. Importing
 * `entry-server.tsx` or `api/hooks.ts` from here would put the application
 * back in it, so `scripts/newsroom-edge.test.ts` holds the bundle's size.
 */
import logoMark from '../../public/logo-mark.svg?raw';
import { renderNewsroomPostDocument } from '../../scripts/newsroom-document';
import { newsroomFirstPaintLogo } from '../../scripts/newsroom-first-paint-theme';
import { buildNewsroomRoutes, type NewsroomApiPost } from '../../scripts/newsroom-prerender';
import { getLoadedDictionary, loadLocaleDictionary } from '../lib/i18n/dictionaries';
import { DEFAULT_LOCALE, type Locale } from '../lib/i18n/types';
import type { SeoData } from '../lib/seo';
import { renderHelpArticleDocument } from '../../scripts/help-document';
import { buildHelpArticleRoute } from '../../scripts/help-prerender';
import type { HelpCmsArticle } from '../lib/helpCms';
import {
  renderHelpMarkdown,
  renderNewsroomBody,
  renderStructuredData,
} from './renderNewsroomArticle';
import { renderSEO, type SEOLocaleSeed } from './renderSeo';

export interface NewsroomEdgeRequest {
  /** `app-shell.html`, as the Pages assets serve it at `/app-shell`. */
  appShell: string;
  /** The post as `GET /api/newsroom/<slug>?locale=` serves it. */
  post: NewsroomApiPost;
  /** The locale of the URL; absent for the default locale's bare path. */
  locale?: Locale;
  /** `GET /api/locales`. */
  localeSeed: SEOLocaleSeed[];
  /** `GET /api/seo?brand=oxy&path=/newsroom/<slug>`, or null. */
  seoData: SeoData | null;
}

/** The complete HTML document for one Newsroom post. */
export async function renderNewsroomPostPage(request: NewsroomEdgeRequest): Promise<string> {
  const locale = request.locale && request.locale !== DEFAULT_LOCALE ? request.locale : undefined;
  // The dictionaries are loaded on demand here, where the build preloads all
  // of them: `<SEO>` and the header copy read them synchronously.
  await Promise.all([loadLocaleDictionary(DEFAULT_LOCALE), loadLocaleDictionary(locale ?? 'en')]);
  const [route] = buildNewsroomRoutes([request.post], locale);
  const copy = getLoadedDictionary(locale ?? DEFAULT_LOCALE);
  if (!route || !copy) throw new Error('[newsroom-edge] nothing to render');
  return renderNewsroomPostDocument({
    appShell: request.appShell,
    route,
    locale,
    copy,
    localeSeed: request.localeSeed,
    seoData: request.seoData,
    logo: newsroomFirstPaintLogo(logoMark),
    renderers: { renderSEO, renderNewsroomBody, renderStructuredData },
  }).html;
}

export interface HelpEdgeRequest {
  /** `app-shell.html`, as the Pages assets serve it at `/app-shell`. */
  appShell: string;
  /** The article as `GET /api/help/<slug>?locale=` serves it. */
  article: HelpCmsArticle;
  /** The locale of the URL; absent for the default locale's bare path. */
  locale?: Locale;
  /** `GET /api/locales`. */
  localeSeed: SEOLocaleSeed[];
  /** `GET /api/seo?brand=oxy&path=/help/<slug>`, or null. */
  seoData: SeoData | null;
}

/** The complete HTML document for one CMS help article. */
export async function renderHelpArticlePage(request: HelpEdgeRequest): Promise<string> {
  const locale = request.locale && request.locale !== DEFAULT_LOCALE ? request.locale : undefined;
  await Promise.all([loadLocaleDictionary(DEFAULT_LOCALE), loadLocaleDictionary(locale ?? 'en')]);
  const copy = getLoadedDictionary(locale ?? DEFAULT_LOCALE);
  if (!copy) throw new Error('[newsroom-edge] nothing to render');
  return renderHelpArticleDocument({
    appShell: request.appShell,
    route: buildHelpArticleRoute(request.article, locale),
    locale,
    copy,
    localeSeed: request.localeSeed,
    seoData: request.seoData,
    renderers: { renderSEO, renderMarkdownBody: renderHelpMarkdown, renderStructuredData },
  }).html;
}
