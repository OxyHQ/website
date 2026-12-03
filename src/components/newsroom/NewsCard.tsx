import { BloomColorScope } from '@oxy.so/bloom/theme';
import type { NewsroomPostSummary } from '../../data/newsroom';
import { useCurrentLocale } from '../../lib/i18n';
import { newsroomThemeFor } from '../../lib/newsroom-theme';
import { usePrefetchNewsroomPost } from '../../api/hooks';
import {
  NEWS_CARD_LINK_CLASS,
  NewsCardTile,
  NewsImage,
  NewsMeta,
  NewsroomArticleLink,
} from './NewsCardTile';

function NewsroomLink({
  article,
  className,
  ariaLabel,
  children,
}: {
  article: NewsroomPostSummary;
  className: string;
  ariaLabel?: string;
  children: React.ReactNode;
}) {
  const preload = usePrefetchNewsroomPost(article.slug);

  return (
    <NewsroomArticleLink
      article={article}
      ariaLabel={ariaLabel}
      className={className}
      prefetch={() => void preload()}
    >
      {children}
    </NewsroomArticleLink>
  );
}

function ThemedCard({
  article,
  children,
}: {
  article: NewsroomPostSummary;
  children: React.ReactElement;
}) {
  return <BloomColorScope colorPreset={newsroomThemeFor(article)}>{children}</BloomColorScope>;
}

function ThemedCardTile({
  article,
  featured,
}: {
  article: NewsroomPostSummary;
  featured?: boolean;
}) {
  const prefetch = usePrefetchNewsroomPost(article.slug);
  return (
    <ThemedCard article={article}>
      <NewsCardTile article={article} featured={featured} prefetch={() => void prefetch()} />
    </ThemedCard>
  );
}

export function NewsCardFeatured({ article }: { article: NewsroomPostSummary }) {
  return <ThemedCardTile article={article} featured />;
}

export function NewsCardGrid({ article }: { article: NewsroomPostSummary }) {
  return <ThemedCardTile article={article} />;
}

export function NewsCardCarousel({ article }: { article: NewsroomPostSummary }) {
  return (
    <ThemedCard article={article}>
      <NewsroomLink article={article} className={NEWS_CARD_LINK_CLASS}>
        <NewsImage
          article={article}
          sizes="(min-width: 768px) 33vw, (min-width: 640px) 50vw, 85vw"
          className="aspect-square w-full"
        />
        <div className="mt-3 flex flex-col gap-1.5 md:pe-6">
          <h3 className="text-heading-xl text-foreground transition-colors group-hover:text-muted-foreground">
            {article.title}
          </h3>
          <NewsMeta article={article} />
        </div>
      </NewsroomLink>
    </ThemedCard>
  );
}

export function NewsCardRow({ article }: { article: NewsroomPostSummary }) {
  return (
    <ThemedCard article={article}>
      <NewsroomLink
        article={article}
        className="group grid w-full grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-4 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:grid-cols-[11.563rem_minmax(0,1fr)] sm:gap-6"
      >
        <NewsImage
          article={article}
          sizes="(min-width: 640px) 185px, 120px"
          className="aspect-square w-full"
        />
        <div className="flex min-w-0 flex-col gap-2">
          <h3 className="text-base font-semibold leading-snug tracking-[-0.01em] text-foreground transition-colors group-hover:text-muted-foreground sm:text-lg">
            {article.title}
          </h3>
          {article.resume && (
            <p className="hidden line-clamp-2 text-sm leading-relaxed text-muted-foreground sm:block">
              {article.resume}
            </p>
          )}
          <NewsMeta article={article} />
        </div>
      </NewsroomLink>
    </ThemedCard>
  );
}

export function NewsCardListRow({ article }: { article: NewsroomPostSummary }) {
  const locale = useCurrentLocale();
  const date = new Date(article.publishedAt).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <article className="group relative border-b border-border py-8 transition-colors hover:border-muted-foreground">
      <div className="flex w-full flex-col items-baseline overflow-hidden md:flex-row">
        <div className="mb-6 w-full text-body-sm md:mb-0 md:flex-[0_0_17.813rem]">
          {article.categories[0] && (
            <div className="me-4 inline text-foreground md:mb-4 md:me-0 md:block">
              {article.categories[0]}
            </div>
          )}
          <time
            className="me-4 inline whitespace-nowrap text-muted-foreground md:me-0 md:block"
            dateTime={article.publishedAt}
          >
            {date}
          </time>
        </div>

        <NewsroomLink
          article={article}
          ariaLabel={`${article.title} - ${article.categories[0] ?? ''} - ${date}`}
          className="w-full max-w-[40.4375rem] flex-auto rounded-sm text-foreground after:absolute after:inset-0 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary md:ps-8"
        >
          <h2 className="text-heading-xl transition-colors group-hover:text-muted-foreground">
            {article.title}
          </h2>
          {article.resume && (
            <p className="mt-3 line-clamp-2 text-body-md text-muted-foreground">{article.resume}</p>
          )}
        </NewsroomLink>
      </div>
    </article>
  );
}
