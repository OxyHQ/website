import type { ReactNode } from 'react';
import type { NewsroomPostSummary } from '../../data/newsroom';
import { useCurrentLocale } from '../../lib/i18n';
import { Link } from '../../lib/navigation';
import { useNewsroomCategoryLabel } from './useNewsroomCategoryLabel';

export const NEWS_CARD_LINK_CLASS =
  'group relative block rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary';

export function NewsroomArticleLink({
  article,
  className,
  ariaLabel,
  staticTheme,
  prefetch,
  children,
}: {
  article: NewsroomPostSummary;
  className: string;
  ariaLabel?: string;
  staticTheme?: string;
  prefetch?: () => void;
  children: ReactNode;
}) {
  return (
    <Link
      to={`/newsroom/${article.slug}`}
      translatedLocales={article.translatedLocales}
      aria-label={ariaLabel}
      data-newsroom-card-theme={staticTheme}
      onPointerEnter={prefetch}
      onPointerDown={prefetch}
      onFocus={prefetch}
      className={className}
    >
      {children}
    </Link>
  );
}

export function NewsImage({
  article,
  className,
  priority = false,
  sizes,
}: {
  article: NewsroomPostSummary;
  className: string;
  priority?: boolean;
  sizes: string;
}) {
  return (
    <div className={`relative overflow-hidden rounded-md bg-surface ${className}`}>
      <div
        aria-hidden
        className="absolute inset-0 flex items-center justify-center bg-surface text-heading-responsive-sm text-muted-foreground"
      >
        Oxy
      </div>
      {article.coverImage && (
        <img
          src={article.coverImage}
          srcSet={article.coverImageSrcSet}
          sizes={article.coverImageSrcSet ? sizes : undefined}
          alt={article.imageAlt?.trim() ?? ''}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          width={1200}
          height={675}
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
          className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.025] motion-reduce:transition-none"
        />
      )}
    </div>
  );
}

export function NewsMeta({ article }: { article: NewsroomPostSummary }) {
  const locale = useCurrentLocale();
  const categoryLabel = useNewsroomCategoryLabel();
  const date = new Date(article.publishedAt).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-body-sm text-muted-foreground">
      {article.categories[0] && <span>{categoryLabel(article.categories[0])}</span>}
      {article.categories[0] && <span aria-hidden>·</span>}
      <time className="whitespace-nowrap" dateTime={article.publishedAt}>
        {date}
      </time>
    </p>
  );
}

export function NewsCardTile({
  article,
  featured = false,
  staticTheme,
  prefetch,
}: {
  article: NewsroomPostSummary;
  featured?: boolean;
  staticTheme?: string;
  prefetch?: () => void;
}) {
  return (
    <NewsroomArticleLink
      article={article}
      className={NEWS_CARD_LINK_CLASS}
      staticTheme={staticTheme}
      prefetch={prefetch}
    >
      {featured ? (
        <>
          <NewsImage
            article={article}
            priority
            sizes="(min-width: 1024px) 75vw, 100vw"
            className="aspect-[4/5] w-full @lg:aspect-video"
          />
          <div className="mt-5 flex max-w-4xl flex-col gap-2 @lg:pe-10">
            <h2 className="text-display-6 text-foreground transition-colors group-hover:text-muted-foreground">
              {article.title}
            </h2>
            <NewsMeta article={article} />
          </div>
        </>
      ) : (
        <>
          <NewsImage
            article={article}
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className="aspect-square w-full"
          />
          <div className="mt-3 flex flex-col gap-1.5">
            <h3 className="text-heading-xl text-foreground transition-colors group-hover:text-muted-foreground">
              {article.title}
            </h3>
            <NewsMeta article={article} />
          </div>
        </>
      )}
    </NewsroomArticleLink>
  );
}
