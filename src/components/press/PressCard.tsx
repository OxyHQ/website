import type { PressArticle } from '../../data/press';
import type { Locale } from '../../lib/i18n/types';

/**
 * One article, read on its publisher's site. The whole card is the link, and it
 * carries the article's language; the date is written in the page's.
 */
export default function PressCard({ article, locale }: { article: PressArticle; locale: Locale }) {
  const date = new Date(article.date).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    // A bare date is midnight UTC; west of it that is still the day before.
    timeZone: 'UTC',
  });
  return (
    <a
      href={article.url}
      target="_blank"
      rel="noopener noreferrer"
      lang={article.locale}
      className="group flex h-full flex-col items-start gap-4 rounded-2xl bg-surface p-6 text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
    >
      <span className="flex items-center gap-3">
        <span className="flex rounded-lg border border-border bg-card p-2 dark:bg-foreground">
          {/* The name beside it says what this is. */}
          <img
            src={article.logo}
            alt=""
            width={48}
            height={48}
            decoding="async"
            className="size-12 object-contain"
          />
        </span>
        <span className="text-body-sm text-foreground">{article.outlet}</span>
      </span>
      <h2 className="text-heading-xl transition-colors group-hover:text-muted-foreground">
        {article.headline}
      </h2>
      {article.quote && <q className="text-body-md text-muted-foreground">{article.quote}</q>}
      <time
        dateTime={article.date}
        lang={locale}
        className="mt-auto text-body-sm text-muted-foreground"
      >
        {date}
      </time>
    </a>
  );
}
