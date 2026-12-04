import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RiLayoutGridLine } from '@oxy.so/bloom/icons/RiLayoutGridLine';
import { RiListUnordered } from '@oxy.so/bloom/icons/RiListUnordered';
import { SegmentedControl, SegmentedControlItem } from '@oxy.so/bloom/segmented-control';
import { useTheme } from '@oxy.so/bloom/theme';
import * as Skeleton from '@oxy.so/bloom/skeleton';
import { useNewsroomPosts, usePage, type PageSection } from '../../api/hooks';
import { newsCategories, type NewsCategory, type NewsroomIndexEntry } from '../../data/newsroom';
import { useCurrentLocale, useTranslation } from '../../lib/i18n';
import {
  INITIAL_NEWSROOM_ARTICLE_COUNT,
  isExternalEntry,
  newsroomIndexEntries,
  orderNewsroomSummaries,
  type NewsroomSort,
} from '../../lib/newsroom-index';
import { AnimatedTitle } from '../ui/AnimatedTitle';
import { ExternalNewsCard, ExternalNewsListRow } from './ExternalNewsCard';
import { NewsCardFeatured, NewsCardGrid, NewsCardListRow } from './NewsCard';
import {
  NEWSROOM_HEADING_CLASS,
  NewsroomArticleGrid,
  NewsroomHeading,
  NewsroomIndexFrame,
} from './NewsroomIndexFrame';
import {
  NewsroomActiveFilters,
  NewsroomFilterMenu,
  NewsroomSortMenu,
} from './NewsroomListControls';

interface NewsroomUI {
  filter: string;
  sort: string;
  newest: string;
  oldest: string;
  loadMore: string;
  clearAll: string;
  noResults: string;
  clearFilters: string;
}

const DEFAULT_UI: NewsroomUI = {
  filter: 'Filter',
  sort: 'Sort',
  newest: 'Newest',
  oldest: 'Oldest',
  loadMore: 'Load more',
  clearAll: 'Clear all',
  noResults: 'No articles match your filters',
  clearFilters: 'Clear filters',
};

const ARTICLE_COUNT_INCREMENT = 6;

type ViewOption = 'grid' | 'list';

function parseUI(sections: PageSection[]): NewsroomUI {
  const items = sections.find((section) => section.type === 'ui')?.items;
  if (!items?.length) return DEFAULT_UI;

  const values = new Map(items.map((item) => [item.key, item.value]));
  return {
    filter: values.get('filter') ?? DEFAULT_UI.filter,
    sort: values.get('sort') ?? DEFAULT_UI.sort,
    newest: values.get('newest') ?? DEFAULT_UI.newest,
    oldest: values.get('oldest') ?? DEFAULT_UI.oldest,
    loadMore: values.get('loadMore') ?? DEFAULT_UI.loadMore,
    clearAll: values.get('clearAll') ?? DEFAULT_UI.clearAll,
    noResults: values.get('noResults') ?? DEFAULT_UI.noResults,
    clearFilters: values.get('clearFilters') ?? DEFAULT_UI.clearFilters,
  };
}

function entryKey(entry: NewsroomIndexEntry): string {
  return isExternalEntry(entry) ? entry.id : (entry._id ?? entry.slug);
}

function isNewsCategory(value: string | null): value is NewsCategory {
  return value !== null && newsCategories.includes(value as NewsCategory);
}

export default function NewsroomIndex() {
  const { t } = useTranslation();
  const locale = useCurrentLocale();
  const { data: pageData } = usePage('newsroom');
  const { data, isPending, isError, refetch } = useNewsroomPosts({ limit: 50 });
  const [searchParams, setSearchParams] = useSearchParams();
  const { colors } = useTheme();
  // Keep the heading visible through the handoff from the prerendered page.
  const [hasStaticHeading] = useState(
    () =>
      typeof document !== 'undefined' &&
      !!document.querySelector('[data-site-first-paint] [data-newsroom-heading]'),
  );

  const categoryParam = searchParams.get('category');
  const activeCategory: NewsCategory = isNewsCategory(categoryParam) ? categoryParam : 'All';
  const activeFilters = searchParams
    .getAll('filter')
    .filter((value): value is NewsCategory => isNewsCategory(value) && value !== 'All');
  const sortBy: NewsroomSort = searchParams.get('sort') === 'oldest' ? 'oldest' : 'newest';
  const view: ViewOption = searchParams.get('display') === 'list' ? 'list' : 'grid';
  const filterKey = activeFilters.join('|');
  const paginationKey = `${activeCategory}\u0000${filterKey}\u0000${sortBy}\u0000${view}`;
  const [pagination, setPagination] = useState({
    key: paginationKey,
    count: INITIAL_NEWSROOM_ARTICLE_COUNT,
  });
  const visibleCount =
    pagination.key === paginationKey ? pagination.count : INITIAL_NEWSROOM_ARTICLE_COUNT;

  const posts = newsroomIndexEntries(data?.posts ?? [], locale);
  const ui = parseUI(pageData?.sections ?? []);
  const availableCategories = newsCategories.filter(
    (category) => category === 'All' || posts.some((post) => post.categories.includes(category)),
  );

  const categoryArticles =
    activeCategory === 'All'
      ? posts
      : posts.filter((post) => post.categories.includes(activeCategory));
  const filteredArticles =
    activeFilters.length === 0
      ? categoryArticles
      : categoryArticles.filter((post) =>
          post.categories.some((category) => activeFilters.includes(category as NewsCategory)),
        );
  const orderedArticles = orderNewsroomSummaries(filteredArticles, sortBy);
  const visibleArticles = orderedArticles.slice(0, visibleCount);
  const hasMore = visibleCount < orderedArticles.length;
  const filterCategories = availableCategories.filter((category) => category !== 'All');
  const sortLabels: Record<NewsroomSort, string> = {
    newest: ui.newest,
    oldest: ui.oldest,
  };

  function selectCategory(category: NewsCategory) {
    const next = new URLSearchParams(searchParams);
    next.delete('filter');
    if (category === 'All') next.delete('category');
    else next.set('category', category);
    setSearchParams(next);
  }

  function toggleFilter(category: NewsCategory) {
    const next = new URLSearchParams(searchParams);
    const filters = activeFilters.includes(category)
      ? activeFilters.filter((item) => item !== category)
      : [...activeFilters, category];
    next.delete('category');
    next.delete('filter');
    for (const filter of filters) next.append('filter', filter);
    setSearchParams(next);
  }

  function clearFilters() {
    const next = new URLSearchParams(searchParams);
    next.delete('category');
    next.delete('filter');
    setSearchParams(next);
  }

  function selectSort(option: NewsroomSort) {
    const next = new URLSearchParams(searchParams);
    if (option === 'newest') next.delete('sort');
    else next.set('sort', option);
    setSearchParams(next);
  }

  function selectView(option: ViewOption) {
    const next = new URLSearchParams(searchParams);
    if (option === 'grid') next.delete('display');
    else next.set('display', option);
    setSearchParams(next);
  }

  const heading = t('newsroom.heading');

  return (
    <NewsroomIndexFrame
      heading={
        hasStaticHeading ? (
          <NewsroomHeading>{heading}</NewsroomHeading>
        ) : (
          <AnimatedTitle as="h1" className={NEWSROOM_HEADING_CLASS}>
            {heading}
          </AnimatedTitle>
        )
      }
      categories={
        <nav
          aria-label="News categories"
          className="pointer-events-auto col-span-full overflow-x-auto py-0.5 [-ms-overflow-style:none] [scrollbar-width:none] @lg:col-span-3 [&::-webkit-scrollbar]:hidden"
        >
          <ul className="flex min-w-max items-center gap-5">
            {availableCategories.map((category) => (
              <li key={category}>
                <button
                  type="button"
                  aria-pressed={activeCategory === category && activeFilters.length === 0}
                  onClick={() => selectCategory(category)}
                  className={`relative cursor-pointer whitespace-nowrap py-1 text-base font-semibold leading-snug transition-colors duration-200 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    activeCategory === category && activeFilters.length === 0
                      ? 'text-foreground after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:bg-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {category}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      }
      controls={
        <>
          <div className="flex items-center gap-2">
            <NewsroomFilterMenu
              label={ui.filter}
              clearAllLabel={ui.clearAll}
              categories={filterCategories}
              active={activeFilters}
              onToggle={toggleFilter}
              onClear={clearFilters}
            />
            <NewsroomSortMenu
              label={ui.sort}
              options={sortLabels}
              value={sortBy}
              onChange={selectSort}
            />
          </div>

          <SegmentedControl
            type="radio"
            label={t('newsroom.viewLabel')}
            value={view}
            onValueChange={selectView}
          >
            {(
              [
                { value: 'grid', label: t('newsroom.gridView'), icon: RiLayoutGridLine },
                { value: 'list', label: t('newsroom.listView'), icon: RiListUnordered },
              ] as const
            ).map((option) => {
              const Icon = option.icon;
              return (
                <SegmentedControlItem
                  key={option.value}
                  value={option.value}
                  accessibilityLabel={option.label}
                >
                  <Icon
                    aria-hidden
                    size="sm"
                    fill={view === option.value ? colors.text : colors.textSecondary}
                  />
                </SegmentedControlItem>
              );
            })}
          </SegmentedControl>
        </>
      }
      activeFilters={
        <NewsroomActiveFilters
          className="mt-4"
          active={activeFilters}
          clearAllLabel={ui.clearAll}
          onRemove={toggleFilter}
          onClear={clearFilters}
        />
      }
    >
      {isPending ? (
        <div className="mt-12 grid w-full grid-cols-1 gap-6 @lg:grid-cols-4">
          <div className="aspect-[4/5] @lg:col-span-3 @lg:aspect-video">
            <Skeleton.Box width="100%" height="100%" borderRadius={6} />
          </div>
          <div className="grid grid-cols-2 gap-6 @sm:grid-cols-3 @lg:grid-cols-1">
            {[0, 1, 2].map((item) => (
              <div key={item} className="aspect-square">
                <Skeleton.Box width="100%" height="100%" borderRadius={6} />
              </div>
            ))}
          </div>
        </div>
      ) : isError && !data ? (
        <div role="alert" className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-lg font-medium text-muted-foreground">
            {t('common.somethingWentWrong')}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-4 cursor-pointer text-sm font-medium text-primary hover:underline"
          >
            {t('common.tryAgain')}
          </button>
        </div>
      ) : visibleArticles.length > 0 ? (
        <>
          {view === 'grid' ? (
            <NewsroomArticleGrid
              articles={visibleArticles}
              featuredHeading={t('newsroom.featuredHeading')}
              renderCard={(entry, featured) => {
                if (isExternalEntry(entry)) {
                  return (
                    <ExternalNewsCard key={entryKey(entry)} entry={entry} featured={featured} />
                  );
                }
                const Card = featured ? NewsCardFeatured : NewsCardGrid;
                return <Card key={entryKey(entry)} article={entry} />;
              }}
            />
          ) : (
            <div className="mt-8 grid w-full grid-cols-1">
              {visibleArticles.map((entry) =>
                isExternalEntry(entry) ? (
                  <ExternalNewsListRow key={entryKey(entry)} entry={entry} />
                ) : (
                  <NewsCardListRow key={entryKey(entry)} article={entry} />
                ),
              )}
            </div>
          )}

          {hasMore && (
            <div className="flex justify-center pt-20">
              <button
                type="button"
                onClick={() =>
                  setPagination({
                    key: paginationKey,
                    count: visibleCount + ARTICLE_COUNT_INCREMENT,
                  })
                }
                className="button-primary inline-flex h-11 cursor-pointer items-center justify-center rounded-full px-6 text-sm font-medium transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {ui.loadMore}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-lg font-medium text-muted-foreground">{ui.noResults}</p>
          {(activeCategory !== 'All' || activeFilters.length > 0) && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 cursor-pointer text-sm font-medium text-primary hover:underline"
            >
              {ui.clearFilters}
            </button>
          )}
        </div>
      )}
    </NewsroomIndexFrame>
  );
}
