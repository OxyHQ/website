import { lazy, Suspense, useEffect, useMemo, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { Link } from '../lib/navigation';
import { BloomColorScope } from '@oxy.so/bloom/theme';
import * as Skeleton from '@oxy.so/bloom/skeleton';
import { useNewsroomPost, useNewsroomPostPreview } from '../api/hooks';
import type { NewsroomPost } from '../data/newsroom';
import { useAdminAccess } from '../hooks/useAdminAccess';
import { newsroomPreviewGate } from '../lib/newsroomPreview';
import { errorStatus } from '../api/client';
import PageShell from '../components/layout/PageShell';
import NewsroomRouteFallback from '../components/newsroom/NewsroomRouteFallback';
import ArticleHero from '../components/newsroom/article/ArticleHero';
import ArticleMarkdown from '../components/newsroom/article/ArticleMarkdown';
import ArticleProducts from '../components/newsroom/article/ArticleProducts';
import ArticleScrollProgress from '../components/newsroom/article/ArticleScrollProgress';
import { extractHeadings } from '../components/newsroom/article/headings';
import ArticleToc from '../components/slices/ArticleToc';
import { WIDE_ARTICLE_BLOCK } from '../components/slices/articleBlock';
import ArticleAuthors from '../components/social/ArticleAuthor';
import StructuredData from '../components/StructuredData';
import { newsroomThemeFor } from '../lib/newsroom-theme';
import { brandConfig } from '../lib/seo';
import { useCurrentLocale } from '../lib/i18n';
import {
  buildNewsroomArticleStructuredData,
  newsroomDocumentLocale,
  newsroomSeoCopy,
} from '../lib/newsroomSeo';
import { markNewsroomArticleReady } from '../lib/newsroom-performance';
import BackToNewsroomButton from '../components/newsroom/article/BackToNewsroomButton';
import DeferredMount from '../components/ui/DeferredMount';

const ArticleCommunity = lazy(() => import('../components/newsroom/article/ArticleCommunity'));
const NewsroomRelatedArticles = lazy(
  () => import('../components/newsroom/article/NewsroomRelatedArticles'),
);

/** Shown while a preview's admin check or post request is in flight: nothing of the post, and never indexable. */
function NewsroomPreviewLoading({ slug }: { slug: string }) {
  return (
    <PageShell
      seo={{
        title: 'Newsroom preview',
        description: 'Newsroom preview.',
        canonicalPath: `/newsroom/preview/${slug}`,
        noIndex: true,
      }}
      className="slice-theme bg-background text-foreground"
      mainClassName="flex-1"
    >
      <div
        data-route-body-loading
        aria-hidden="true"
        className="container pb-24 pt-20 motion-safe:animate-pulse"
      >
        <div className="mx-auto h-12 w-full max-w-3xl rounded-xl bg-muted" />
      </div>
    </PageShell>
  );
}

function NewsroomPostUnavailable({
  slug,
  missing,
  isFetching,
  refetch,
  preview,
}: {
  slug: string;
  missing: boolean;
  isFetching: boolean;
  refetch: () => void;
  preview: boolean;
}) {
  return (
    <PageShell
      seo={{
        title: missing ? 'Post not found' : 'Newsroom temporarily unavailable',
        description: missing
          ? 'This Newsroom article could not be found.'
          : 'This Newsroom article could not be loaded right now.',
        canonicalPath: preview ? `/newsroom/preview/${slug}` : `/newsroom/${slug}`,
        noIndex: true,
      }}
      className="slice-theme bg-background text-foreground"
      mainClassName="flex flex-1 flex-col items-center justify-center gap-4"
    >
      <h1 className="text-subheading-2 text-foreground">
        {missing ? 'Post not found' : 'The article could not be loaded'}
      </h1>
      {!missing && (
        <button
          type="button"
          disabled={isFetching}
          onClick={() => refetch()}
          className="rounded-full bg-primary px-5 py-2.5 text-body-3 text-primary-foreground transition-opacity disabled:opacity-50"
        >
          {isFetching ? 'Retrying…' : 'Try again'}
        </button>
      )}
      <Link to="/newsroom" className="text-body-3 text-primary hover:underline">
        Back to Newsroom
      </Link>
    </PageShell>
  );
}

/**
 * Says the page is a preview, in the page's own flow and outside the article, so
 * the article itself is byte-for-byte what readers get. A plain anchor: the
 * admin is a separate route tree with no locale prefix.
 */
function NewsroomPreviewBanner({ post }: { post: NewsroomPost }) {
  return (
    <div
      role="status"
      data-newsroom-preview-banner
      className="border-b border-border bg-surface px-4 py-2 text-center text-body-sm text-muted-foreground"
    >
      {post.status === 'published'
        ? 'Preview of a published post. '
        : `Preview of an unpublished post (${post.status ?? 'draft'}). Only site admins can see this page. `}
      <a href="/admin/newsroom/" className="text-primary hover:underline">
        Back to the admin
      </a>
    </div>
  );
}

/**
 * One article, as readers see it. The public page and the admin preview render
 * this same component, so a preview cannot drift from the published page; the
 * preview differs only where it must: it is `noindex`, announces no structured
 * data or translations, and leaves out the comment and like widgets, which would
 * write to a post nobody can reach yet.
 */
function NewsroomArticle({ post, preview }: { post: NewsroomPost; preview: boolean }) {
  const readingBodyRef = useRef<HTMLDivElement>(null);
  // Host-aware so an article read on fairco.in never emits oxy.so JSON-LD.
  const { origin, siteName, ogImage } = brandConfig(
    typeof window === 'undefined' ? undefined : window.location.hostname,
  );
  const locale = useCurrentLocale();
  const headings = useMemo(() => extractHeadings(post.content ?? ''), [post.content]);

  useEffect(() => {
    if (!preview) markNewsroomArticleReady(post.slug);
  }, [post.slug, preview]);

  const url = `${origin}/newsroom/${post.slug}/`;

  return (
    <BloomColorScope colorPreset={newsroomThemeFor(post)}>
      <PageShell
        seo={
          preview
            ? {
                ...newsroomSeoCopy(post, siteName),
                canonicalPath: `/newsroom/preview/${post.slug}`,
                noIndex: true,
              }
            : {
                ...newsroomSeoCopy(post, siteName),
                canonicalPath: `/newsroom/${post.slug}`,
                translatedLocales: post.translatedLocales,
                ogImage: post.ogImage || post.coverImage,
                ogType: 'article',
                publishedTime: post.publishedAt,
                modifiedTime: post.updatedAt,
                author: post.authorUsername,
              }
        }
        className="slice-theme bg-background text-foreground"
        mainClassName="flex-1"
      >
        {preview && <NewsroomPreviewBanner post={post} />}
        {!preview && (
          <StructuredData
            data={buildNewsroomArticleStructuredData(
              post,
              { origin, siteName, ogImage },
              newsroomDocumentLocale(post, locale),
            )}
          />
        )}
        <article className="mt-10 flex flex-col gap-12 bg-background md:gap-16">
          <ArticleHero post={post} url={url} />

          <section data-article-body className="w-full bg-background text-foreground">
            <div className="container grid grid-cols-8 place-items-start gap-x-2.5 pb-24 pt-10 sm:grid-cols-12 sm:gap-x-5 sm:pt-16 md:gap-x-6 md:pb-32 2xl:pb-40">
              {headings.length > 0 && (
                <ArticleToc
                  entries={headings.map((heading) => ({
                    id: heading.id,
                    label: heading.text,
                    level: heading.level,
                  }))}
                />
              )}

              <div className="contents">
                <div ref={readingBodyRef} data-reading-body className="contents">
                  <ArticleMarkdown content={post.content} />
                </div>
                <ArticleProducts post={post} />

                <footer
                  data-toc-skip
                  data-toc-collision-target
                  className={`${WIDE_ARTICLE_BLOCK} mt-14 w-full lg:mt-20`}
                >
                  <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
                    <BackToNewsroomButton />
                    <div className="text-body-sm text-muted-foreground">
                      {post.authorUsername ? (
                        <span>By {post.authorUsername}</span>
                      ) : post.oxyUserId ? (
                        <ArticleAuthors userIds={[post.oxyUserId]} />
                      ) : null}
                    </div>
                  </div>
                  {post.tags.length > 0 && (
                    <div className="mb-8 flex flex-wrap gap-2" aria-label="Article tags">
                      {post.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-surface px-3 py-1.5 text-body-sm text-muted-foreground"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {!preview && (
                    <DeferredMount
                      fallback={
                        <div className="mt-6 h-24">
                          <Skeleton.Box width="100%" height="100%" borderRadius={12} />
                        </div>
                      }
                    >
                      <Suspense
                        fallback={<div className="mt-6 h-24 rounded-radius-12 bg-surface" />}
                      >
                        <ArticleCommunity post={post} url={url} />
                      </Suspense>
                    </DeferredMount>
                  )}
                </footer>
              </div>
            </div>
          </section>
          <ArticleScrollProgress key={post.slug} bodyRef={readingBodyRef} />
        </article>

        <DeferredMount rootMargin="900px 0px">
          <Suspense fallback={null}>
            <NewsroomRelatedArticles post={post} />
          </Suspense>
        </DeferredMount>
      </PageShell>
    </BloomColorScope>
  );
}

export default function NewsroomPostPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { data: post, error, isLoading, isFetching, refetch } = useNewsroomPost(slug);

  if (isLoading) {
    return <NewsroomRouteFallback />;
  }

  if (!post) {
    return (
      <NewsroomPostUnavailable
        slug={slug}
        missing={errorStatus(error) === 404}
        isFetching={isFetching}
        refetch={() => void refetch()}
        preview={false}
      />
    );
  }

  return <NewsroomArticle post={post} preview={false} />;
}

/**
 * `/newsroom/preview/:slug`: a post in any status, for a signed-in site admin.
 *
 * The server's answer to "are you an admin?" decides, never a guess here, and
 * the post is requested only once it says yes. Everyone else, signed out
 * included, gets the page the site shows for a post that does not exist, and
 * the draft's existence is never confirmed to them.
 */
export function NewsroomPostPreviewPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const access = useAdminAccess();
  const gate = newsroomPreviewGate(access);
  const {
    data: post,
    error,
    isLoading,
    isFetching,
    refetch,
  } = useNewsroomPostPreview(slug, gate === 'allowed');

  if (gate === 'checking' || (gate === 'allowed' && isLoading)) {
    return <NewsroomPreviewLoading slug={slug} />;
  }

  if (gate === 'denied' || !post) {
    return (
      <NewsroomPostUnavailable
        slug={slug}
        missing={gate === 'denied' || errorStatus(error) === 404}
        isFetching={isFetching}
        refetch={() => void refetch()}
        preview
      />
    );
  }

  return <NewsroomArticle post={post} preview />;
}
