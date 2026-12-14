import type { NewsroomPost, NewsroomPostSummary } from '../src/data/newsroom';
import type { Locale } from '../src/lib/i18n/types';
import {
  NEWSROOM_BOOTSTRAP_ID,
  NEWSROOM_INDEX_BOOTSTRAP_ID,
  newsroomBootstrapPayload,
  newsroomIndexBootstrapPayload,
} from '../src/lib/newsroom-bootstrap';
import {
  buildNewsroomArticleStructuredData,
  newsroomDocumentLocale,
  newsroomSeoCopy,
} from '../src/lib/newsroomSeo';
import { resolveResponsiveImage } from '../src/lib/responsiveImage';
import { brandConfig } from '../src/lib/seo';

export type NewsroomApiPost = Omit<NewsroomPost, 'coverImage' | 'ogImage'> & {
  /** The post's body, in markdown. The list endpoint already returns it. */
  ogImage?:
    | string
    | { url?: string; thumbnails?: { sm?: string; md?: string; lg?: string } }
    | null;
  coverImage?:
    | string
    | { url?: string; thumbnails?: { sm?: string; md?: string; lg?: string } }
    | null;
};

export const NEWSROOM_PRERENDER_MARKER = '<meta data-prerender-kind="newsroom-post">';

const HTML_TEXT_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtmlText(value: string): string {
  return value.replace(/[&<>"']/g, (character) => HTML_TEXT_ESCAPES[character] ?? character);
}

/**
 * An inert template keeps the full post in the initial document without
 * requiring an inline executable script (and therefore without weakening CSP).
 * Entity escaping is decoded back to the original JSON by `textContent` when
 * `seedNewsroomBootstrap` reads it in the browser.
 */
export function renderNewsroomBootstrapTemplate(post: NewsroomPost, locale?: Locale): string {
  const payload = JSON.stringify(newsroomBootstrapPayload(post, locale));
  return `<template id="${NEWSROOM_BOOTSTRAP_ID}">${escapeHtmlText(payload)}</template>`;
}

export function renderNewsroomIndexBootstrapTemplate(posts: NewsroomPostSummary[]): string {
  const payload = JSON.stringify(newsroomIndexBootstrapPayload(posts));
  return `<template id="${NEWSROOM_INDEX_BOOTSTRAP_ID}">${escapeHtmlText(payload)}</template>`;
}

function newsroomMediaUrl(field: unknown, preferThumbnail = false): string | undefined {
  if (typeof field === 'string' && field.length > 0) return field;
  if (!field || typeof field !== 'object') return undefined;

  const media = field as {
    url?: unknown;
    thumbnails?: { sm?: unknown; md?: unknown; lg?: unknown };
  };
  const thumbnails = [media.thumbnails?.lg, media.thumbnails?.md, media.thumbnails?.sm];
  const candidates = preferThumbnail ? [...thumbnails, media.url] : [media.url, ...thumbnails];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.length > 0) return candidate;
  }
  return undefined;
}

function newsroomImage(post: NewsroomApiPost): string | undefined {
  return newsroomMediaUrl(post.ogImage) ?? newsroomMediaUrl(post.coverImage);
}

export function normalizeNewsroomPost(post: NewsroomApiPost): NewsroomPost {
  const cover = resolveResponsiveImage(post.coverImage);
  return {
    ...post,
    // The cover is an in-page visual, so use the generated 800px variant when
    // available. The original remains the social image below, where crawlers
    // need the largest asset. This avoids bootstrapping multi-megabyte PNGs.
    coverImage: cover.src,
    coverImageSrcSet: cover.srcSet,
    ogImage: newsroomMediaUrl(post.ogImage),
  };
}

function newsroomDateline(post: NewsroomApiPost): string | undefined {
  const published = post.publishedAt
    ? new Date(post.publishedAt).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : undefined;
  return [post.categories?.[0], published].filter(Boolean).join(' · ') || undefined;
}

/**
 * The prerendered documents for the articles the API served in `locale`. The
 * English route and every locale mirror are built here, so both get the same
 * article layout, head and JSON-LD. `url` and `canonicalPath` stay bare.
 */
export function buildNewsroomRoutes(posts: NewsroomApiPost[], locale?: Locale) {
  const brand = brandConfig();

  return posts.map((post) => {
    const image = newsroomImage(post);
    const normalizedPost = normalizeNewsroomPost(post);
    return {
      url: `/newsroom/${post.slug}`,
      body: post.content
        ? {
            heading: post.title,
            meta: newsroomDateline(post),
            standfirst: post.resume,
            markdown: post.content,
            newsroomPost: normalizedPost,
          }
        : undefined,
      seo: {
        ...newsroomSeoCopy(post, brand.siteName),
        canonicalPath: `/newsroom/${post.slug}`,
        translatedLocales: post.translatedLocales,
        ogImage: image,
        ogType: 'article',
        publishedTime: post.publishedAt,
        modifiedTime: post.updatedAt,
        author: post.authorUsername,
      },
      structuredData: buildNewsroomArticleStructuredData(
        normalizedPost,
        brand,
        newsroomDocumentLocale(post, locale),
      ),
      prerenderKind: 'newsroom-post' as const,
    };
  });
}
