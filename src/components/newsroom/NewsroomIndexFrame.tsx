import type { ReactNode } from 'react';
import type { NewsroomPostSummary } from '../../data/newsroom';

export const NEWSROOM_HEADING_CLASS = 'text-heading-responsive-lg text-foreground';

export function NewsroomHeading({ children }: { children: string }) {
  return (
    <h1 data-newsroom-heading className={NEWSROOM_HEADING_CLASS} style={{ fontKerning: 'none' }}>
      {children}
    </h1>
  );
}

export function NewsroomIndexFrame({
  heading,
  categories,
  controls,
  activeFilters,
  children,
}: {
  heading: ReactNode;
  categories?: ReactNode;
  controls?: ReactNode;
  activeFilters?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main id="main" tabIndex={-1} className="@container relative z-[1] flex-1 outline-none">
      <div className="container @container flex flex-col gap-5 pb-20 pt-20 md:pb-28 md:pt-10">
        <header className="flex flex-col gap-1">{heading}</header>
        <div className="pointer-events-none z-10 grid min-h-[34px] grid-cols-1 @lg:grid-cols-4">
          {categories}
        </div>
        <div className="mt-16 flex flex-col gap-20 @md:gap-30">
          <section className="@container -mt-20 @lg:-mt-[calc(6rem+0.5ex)]">
            <div className="relative flex flex-col @lg:flex-row @lg:items-center @lg:justify-between">
              <div />
              <hr className="mb-1 mt-4 border-t border-border @lg:hidden" />
              <div className="flex min-h-10 items-center justify-between gap-4 @lg:justify-end">
                {controls}
              </div>
            </div>
            {activeFilters}
            {children}
          </section>
        </div>
      </div>
    </main>
  );
}

export function NewsroomArticleGrid({
  articles,
  featuredHeading,
  renderCard,
}: {
  articles: NewsroomPostSummary[];
  featuredHeading: string;
  renderCard: (article: NewsroomPostSummary, featured?: boolean) => ReactNode;
}) {
  const [featured, ...remaining] = articles;
  if (!featured) return null;

  const rail = remaining.slice(0, 3);
  const grid = remaining.slice(3);

  return (
    <>
      <div className="mt-12 grid w-full grid-cols-1 gap-6 @lg:grid-cols-4">
        <div className="self-start @lg:sticky @lg:top-[calc(var(--site-header-occlusion-bottom)+1rem)] @lg:col-span-3">
          {renderCard(featured, true)}
        </div>

        <aside
          aria-label={featuredHeading}
          className="grid grid-cols-2 gap-x-4 gap-y-10 @sm:grid-cols-3 @lg:grid-cols-1 @lg:gap-x-0 @lg:gap-y-12"
        >
          {rail.map((article) => renderCard(article))}
        </aside>
      </div>

      {grid.length > 0 && (
        <div className="mt-20 grid grid-cols-1 gap-x-6 gap-y-20 @sm:grid-cols-2 @md:grid-cols-3">
          {grid.map((article) => renderCard(article))}
        </div>
      )}
    </>
  );
}
