import type { ReactNode } from 'react';
import type { NewsroomPost } from '../../../data/newsroom';
import type { Locale } from '../../../lib/i18n/types';
import { Link } from '../../../lib/navigation';

const COVER_SIZES =
  '(min-width: 90rem) 69.75rem, (min-width: 64rem) calc(83.333vw - 5.25rem), (min-width: 48rem) calc(83.333vw - 2.75rem), (min-width: 40rem) calc(100vw - 3rem), calc(100vw - 2.5rem)';

/** The same editorial grid serves both the built HTML and the interactive article. */
export default function ArticleHeroFrame({
  post,
  locale,
  children,
}: {
  post: NewsroomPost;
  locale: Locale;
  children?: ReactNode;
}) {
  const date = new Date(post.publishedAt).toLocaleDateString(locale, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <header className="w-full text-foreground">
      <div className="container grid grid-cols-8 gap-x-2.5 sm:grid-cols-12 sm:gap-x-5 md:gap-x-6">
        <div className="col-span-full mb-8 flex flex-wrap items-center justify-center gap-4 text-center text-body-sm text-muted-foreground">
          <time dateTime={post.publishedAt}>{date}</time>
          {post.categories.map((category) => (
            <Link
              key={category}
              to={`/newsroom?category=${encodeURIComponent(category)}`}
              className="text-primary underline-offset-4 hover:underline"
            >
              {category}
            </Link>
          ))}
        </div>

        <h1 className="col-span-full text-balance text-center text-primary text-heading-3 md:col-start-2 md:col-span-10 lg:col-start-3 lg:col-span-8">
          {post.title}
        </h1>

        {post.resume && (
          <p className="col-span-full mt-6 text-balance text-center text-foreground text-body-1 md:col-start-2 md:col-span-10 lg:col-start-3 lg:col-span-8">
            {post.resume}
          </p>
        )}
      </div>

      <div className="container grid grid-cols-8 gap-x-2.5 pt-20 sm:grid-cols-12 sm:gap-x-5 md:gap-x-6">
        <div className="col-span-full flex items-center justify-between gap-3 border-t border-border pt-3 lg:col-start-4 lg:col-span-6">
          {children ?? <span className="min-h-10" aria-hidden="true" />}
        </div>
      </div>

      {post.coverImage && (
        <div className="container mt-12 grid grid-cols-8 gap-x-2.5 sm:grid-cols-12 sm:gap-x-5 md:gap-x-6 md:mt-16">
          <figure className="col-span-full md:col-start-2 md:col-span-10">
            <img
              src={post.coverImage}
              srcSet={post.coverImageSrcSet}
              sizes={post.coverImageSrcSet ? COVER_SIZES : undefined}
              alt={post.imageAlt ?? ''}
              width={1440}
              height={810}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="aspect-video w-full rounded-radius-12 object-cover object-center"
            />
          </figure>
        </div>
      )}
    </header>
  );
}
