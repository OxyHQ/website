import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RiSearchLine } from '@oxy.so/bloom/icons/RiSearchLine';
import { useProducts, type ProductRecord } from '../../api/hooks';
import { appSocialImage } from '../../data/appSocialImages';
import { appDetailPath } from '../../data/consolidatedApps';
import { Link } from '../../lib/navigation';
import { useTranslation } from '../../lib/i18n';
import AppCard, { AppIcon } from './AppCard';
import {
  canonicalCategory,
  catalogueEntries,
  categoryKey,
  categoryLabel,
  subtitle,
} from './catalogue';
import { AppRail, AppShelf } from './AppRail';
import Button from '../ui/Button';
import FairCoinSection from '../sections/FairCoinSection';
import '../../styles/landing.css';

// The artwork and story point at the same app. Only live listings can appear.
const features = [
  { id: 'allo', title: 'A private chat with a friend' },
  { id: 'mention', title: 'Find your next conversation' },
  { id: 'inbox', title: 'Make time for your mail' },
  { id: 'astro', title: 'Browse two pages side by side' },
  { id: 'mercaria', title: 'Discover a new marketplace' },
];

function Featured({ products }: { products: ProductRecord[] }) {
  const stories = features.flatMap(({ id, title }) => {
    const product = products.find((item) => item.productId === id);
    const artwork = appSocialImage(`/apps/${id}`);
    return product && artwork ? [{ product, title, artwork }] : [];
  });
  if (!stories.length) return null;
  return (
    <AppRail title="Featured" className="md:auto-cols-[calc((100%-1.25rem)/2)]">
      {stories.map(({ product, title, artwork }, index) => (
        <li key={product.productId}>
          <Link
            to={appDetailPath(product.productId)}
            className="group relative isolate flex aspect-[6/5] min-h-72 flex-col justify-between overflow-hidden rounded-3xl bg-foreground text-background focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-ring sm:aspect-[16/10]"
          >
            <img
              src={artwork}
              alt=""
              loading={index < 2 ? 'eager' : 'lazy'}
              width={1200}
              height={630}
              className="absolute inset-0 -z-20 size-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
            />
            <div className="relative bg-linear-to-b from-foreground/95 to-foreground/80 px-5 pt-5 pb-2 after:absolute after:inset-x-0 after:top-full after:h-16 after:bg-linear-to-b after:from-foreground/80 after:to-transparent lg:px-7 lg:pt-7">
              <p className="text-xs font-semibold uppercase tracking-wider">
                {categoryLabel(product) || product.name}
              </p>
              <h3 className="mt-2 max-w-[15ch] text-balance text-subtitle font-bold tracking-tight">
                {title}
              </h3>
            </div>
            <div className="relative flex items-center gap-3 bg-card/95 px-4 py-3 text-card-foreground backdrop-blur-xl lg:px-6">
              <span className="size-12 shrink-0">
                <AppIcon product={product} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{product.name}</p>
                <p className="truncate text-sm text-muted-foreground">{subtitle(product)}</p>
              </div>
              <span className="rounded-full bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground">
                View
              </span>
            </div>
          </Link>
        </li>
      ))}
    </AppRail>
  );
}

export default function AppsContent() {
  const { data: products, isPending, isError, refetch } = useProducts({ surface: 'products' });
  const [params] = useSearchParams();
  const [search, setSearch] = useState('');
  const { t } = useTranslation();
  const category = canonicalCategory(params.get('category') || '');
  const query = search.toLowerCase().trim();
  const catalogue = catalogueEntries(products ?? []).sort((a, b) => a.order - b.order);
  const live = catalogue.filter((item) => item.lifecycle === 'live');
  const upcoming = catalogue.filter((item) => item.lifecycle !== 'live');
  const categories = new Map<string, string>();
  for (const product of live) {
    const key = categoryKey(product);
    if (!categories.has(key))
      categories.set(
        key,
        key === 'apps'
          ? 'Everyday essentials'
          : categoryLabel(product) || (key === 'infrastructure' ? 'Infrastructure' : 'Other'),
      );
  }
  const items = category ? catalogue.filter((item) => categoryKey(item) === category) : catalogue;
  const results = items.filter((item) =>
    [item.name, item.productId, subtitle(item), item.description, categoryLabel(item)].some(
      (value) => value?.toLowerCase().includes(query),
    ),
  );

  return (
    <>
      <div className="container space-y-8 py-8 text-foreground lg:py-12">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            {category && (
              <Link
                to="/apps/"
                className="mb-3 inline-block font-medium text-primary-text hover:underline"
              >
                All apps
              </Link>
            )}
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
              {category ? categories.get(category) || 'Apps' : 'Apps'}
            </h1>
          </div>
          <label className="flex min-h-11 w-full items-center gap-2 rounded-full bg-surface px-4 text-muted-foreground focus-within:outline-2 focus-within:outline-ring sm:w-72">
            <RiSearchLine width={19} height={19} fill="currentColor" aria-hidden />
            <input
              type="search"
              aria-label="Search apps"
              className="min-w-0 flex-1 bg-transparent text-foreground placeholder:text-muted-foreground outline-none"
              value={search}
              placeholder="Search apps"
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        </header>
        {isPending ? (
          <p role="status">{t('common.loading')}</p>
        ) : !products && isError ? (
          <div className="space-y-4">
            <p role="status">The app catalogue couldn’t load.</p>
            <Button onClick={() => void refetch()}>Try again</Button>
          </div>
        ) : query || category || !catalogue.length ? (
          <div>
            <p role="status" className="mb-3 text-muted-foreground">
              {results.length
                ? `${results.length} ${results.length === 1 ? 'app' : 'apps'}`
                : t('common.noResults')}
            </p>
            <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((item) => (
                <li key={item.productId} className="min-w-0 border-t border-border/60">
                  <AppCard product={item} />
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <>
            <Featured products={live} />
            <div className="space-y-9 [&>section]:border-t [&>section]:border-border/60 [&>section]:pt-6">
              {Array.from(categories, ([key, label]) => (
                <AppShelf
                  key={key}
                  title={label}
                  products={live.filter((item) => categoryKey(item) === key)}
                  more={`/apps/?category=${encodeURIComponent(key)}`}
                />
              ))}
              <AppShelf title="In development" products={upcoming} />
            </div>
          </>
        )}
        <nav
          aria-label="More from Oxy"
          className="flex flex-wrap gap-x-7 gap-y-3 border-t border-border/60 py-6 font-medium text-primary-text [&>a:hover]:underline"
        >
          <Link to="/developers/docs/">Developer documentation</Link>
          <Link to="/developers/docs/api/">API reference</Link>
          <Link to="/transparency/charter/">Founding Charter</Link>
        </nav>
      </div>
      {!query && !category && (
        <div className="oxy-landing">
          <FairCoinSection />
        </div>
      )}
    </>
  );
}
