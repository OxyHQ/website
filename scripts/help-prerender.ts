/**
 * A help article kept in the CMS, as the route the build writes and the edge
 * serves: its head, its prose and its structured data, built from the API's own
 * answer. Pure, like `newsroom-prerender.ts`: the build calls it for every
 * article it finds, and the Pages middleware for one published after the deploy.
 */
import {
  helpCmsCategoryId,
  helpCmsDescription,
  helpCmsPath,
  type HelpCmsArticle,
} from '../src/lib/helpCms';
import { HELP_BOOTSTRAP_ID, helpBootstrapPayload } from '../src/lib/help-bootstrap';
import { buildLocalizedSeoUrl } from '../src/lib/seoUrl';
import { helpSocialImage } from '../src/data/helpSocialImages';
import { DEFAULT_LOCALE, type Locale } from '../src/lib/i18n/types';
import { brandConfig } from '../src/lib/seo';
import type { SEORenderInput } from '../src/ssr/renderSeo';
import { escapeHtml } from './escape-html';

/** Marker read by the Pages middleware: this document is a CMS help article, built ahead of time. */
export const HELP_PRERENDER_MARKER = '<meta data-prerender-kind="help-article">';

export interface HelpArticleRoute {
  /** The route as the build names it: no trailing slash, the locale prefix when there is one. */
  url: string;
  seo: SEORenderInput;
  body: { heading: string; standfirst: string; markdown: string };
  structuredData: Record<string, unknown>;
  lastmod?: string;
  /** The article as the API served it, for the app to start from. */
  article: HelpCmsArticle;
  locale?: Locale;
}

/**
 * The route of one article in one language. `article` is what
 * `GET /api/help/<slug>?locale=` answered, so its words are the language's own
 * when `translatedLocales` names it. A language the article is not translated
 * into has no route of its own: it is the default-language one.
 */
export function buildHelpArticleRoute(article: HelpCmsArticle, locale?: Locale): HelpArticleRoute {
  const inLocale = locale && locale !== DEFAULT_LOCALE ? locale : undefined;
  const description = helpCmsDescription(article);
  const origin = brandConfig().origin;
  const canonicalPath = `/help/${article.slug}`;
  const url = buildLocalizedSeoUrl(
    origin,
    canonicalPath,
    inLocale ?? DEFAULT_LOCALE,
    DEFAULT_LOCALE,
  );
  return {
    url: helpCmsPath(article.slug, inLocale).replace(/\/$/, ''),
    seo: {
      title: article.title,
      description,
      canonicalPath,
      ogImage: helpSocialImage(helpCmsCategoryId(article)),
      ogType: 'article',
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      translatedLocales: [DEFAULT_LOCALE, ...(article.translatedLocales ?? [])],
    },
    body: {
      heading: article.title,
      standfirst: description,
      markdown: article.content ?? '',
    },
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: article.title,
      description,
      inLanguage: inLocale ?? DEFAULT_LOCALE,
      datePublished: article.publishedAt,
      dateModified: article.updatedAt ?? article.publishedAt,
      mainEntityOfPage: url,
      publisher: { '@type': 'Organization', name: brandConfig().siteName, url: `${origin}/` },
    },
    lastmod: article.updatedAt ?? article.publishedAt,
    article,
    locale: inLocale,
  };
}

/**
 * An inert template carries the article for the app without an inline script
 * the site's CSP would have to allow; `seedHelpBootstrap` reads it back.
 */
export function renderHelpBootstrapTemplate(article: HelpCmsArticle, locale?: Locale): string {
  const payload = JSON.stringify(helpBootstrapPayload(article, locale));
  return `<template id="${HELP_BOOTSTRAP_ID}">${escapeHtml(payload)}</template>`;
}
