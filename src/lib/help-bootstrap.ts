import type { QueryClient } from '@tanstack/react-query';
import { helpArticleQueryKey, type HelpCmsArticle } from './helpCms';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type Locale } from './i18n/types';

/**
 * The CMS help article a prerendered document carries for the app, the way a
 * Newsroom post does: an inert `<template>`, so the data rides along without an
 * inline script the site's CSP would have to allow.
 */
export const HELP_BOOTSTRAP_ID = 'help-article-bootstrap';

interface HelpBootstrapPayload {
  locale: Locale;
  article: HelpCmsArticle;
}

function isPayload(value: unknown): value is HelpBootstrapPayload {
  if (!value || typeof value !== 'object') return false;
  const payload = value as Partial<HelpBootstrapPayload>;
  return (
    typeof payload.locale === 'string' &&
    SUPPORTED_LOCALES.includes(payload.locale as Locale) &&
    !!payload.article &&
    typeof payload.article.slug === 'string' &&
    typeof payload.article.title === 'string' &&
    typeof payload.article.summary === 'string' &&
    typeof payload.article.content === 'string'
  );
}

/** `locale` keys the seeded query, so it must be the language `article` is in. */
export function helpBootstrapPayload(
  article: HelpCmsArticle,
  locale: Locale = DEFAULT_LOCALE,
): HelpBootstrapPayload {
  return { locale, article };
}

/**
 * Seeds the article's query before React's first render, so a direct visit never
 * goes from readable prose to a loader (and the document's title and description
 * are never replaced by a placeholder's while the request is in flight).
 */
export function seedHelpBootstrap(client: QueryClient, doc: Document = document): void {
  const template = doc.getElementById(HELP_BOOTSTRAP_ID);
  if (!(template instanceof HTMLTemplateElement)) return;
  let payload: unknown;
  try {
    payload = JSON.parse(template.content.textContent ?? '');
  } catch {
    return;
  }
  if (!isPayload(payload)) return;
  client.setQueryData(helpArticleQueryKey(payload.article.slug, payload.locale), payload.article, {
    updatedAt: Date.now(),
  });
}
