import { useParams } from 'react-router-dom';
import { RiArrowLeftSLine } from '@oxy.so/bloom/icons/RiArrowLeftSLine';
import { RiShare2Line } from '@oxy.so/bloom/icons/RiShare2Line';
import { Link } from '../../lib/navigation';
import * as Skeleton from '@oxy.so/bloom/skeleton';
import { errorStatus } from '../../api/client';
import { useProduct, useProducts, type ProductRecord } from '../../api/hooks';
import { getStaticChangelog } from '../../content/changelog-loader';
import { useTranslation } from '../../lib/i18n';
import { useCopyToClipboard } from '../../lib/useCopyToClipboard';
import Button from '../ui/Button';
import SEO from '../SEO';
import { publicAppListing } from '../../data/publicAppListing';
import { APP_CARD_IMAGES } from '../../data/appCardImages';
import { appSocialImage } from '../../data/appSocialImages';
import StructuredData from '../StructuredData';
import { appActions, appSeoDescription } from '../../data/productSites';
import { OXY_ORGANIZATION_REF } from '../../lib/structuredData';
import AppCard, { AppIcon } from './AppCard';
import { catalogueEntries, categoryKey, categoryLabel, subtitle } from './catalogue';
import { AppRail } from './AppRail';
import { markBrand } from '../../lib/trademark';
import AlloPreview from './AlloPreview';

const SCREENSHOTS: Record<string, string[]> = {
  mention: ['/images/screenshots/mention-app.png?v=20261030'],
  alia: ['/images/screenshots/alia-app.png?v=20261030'],
  inbox: ['/images/screenshots/inbox-app.png?v=20261030', '/images/screenshots/inbox-mobile.png'],
  homiio: ['/images/screenshots/homiio-app.png?v=20261030'],
  mercaria: ['/images/screenshots/mercaria-app.png?v=20261030'],
  astro: ['/images/astro/window.webp', '/images/astro/split.webp', '/images/astro/privacy.webp'],
};

function AppShare({ name }: { name: string }) {
  const { t } = useTranslation();
  const { copy } = useCopyToClipboard();
  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: name, url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
      }
    }
    await copy(url, t('common.linkCopied'));
  }
  return (
    <button
      type="button"
      onClick={share}
      className="inline-flex min-h-11 items-center gap-2 rounded-full px-2 font-medium text-primary-text hover:bg-surface focus-visible:outline-2 focus-visible:outline-ring"
    >
      <RiShare2Line width={18} height={18} fill="currentColor" aria-hidden />{' '}
      {t('storeProduct.share')}
    </button>
  );
}

function ProductPreview({ product }: { product: ProductRecord }) {
  if (product.productId === 'allo') {
    return (
      <>
        <AlloPreview />
        <p className="mt-2 text-sm text-muted-foreground">
          Illustrated with sample conversations and settings.
        </p>
      </>
    );
  }
  const shots = SCREENSHOTS[product.productId];
  const art = appSocialImage(`/apps/${product.productId}`);
  if (!shots)
    return art ? (
      <img alt="" src={art} width={1200} height={630} className="w-full max-w-3xl rounded-3xl" />
    ) : null;
  return (
    <AppRail title="Screenshots" className="sm:auto-cols-[min(90%,42rem)]">
      {shots.map((src) => (
        <li key={src}>
          <a
            href={src}
            className="block overflow-hidden rounded-2xl bg-surface focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img
              src={src}
              alt={`${product.name} ${src.includes('mobile') ? 'on mobile' : 'on desktop'}${product.productId === 'inbox' ? ' with sample messages' : ''}`}
              className="aspect-[8/5] w-full object-contain"
              decoding="async"
            />
          </a>
        </li>
      ))}
    </AppRail>
  );
}

export default function AppDetailContent() {
  const { name = '' } = useParams<{ name: string }>();
  const { t } = useTranslation();
  const { data: entry, isPending, error, refetch } = useProduct(name);
  const product = entry && publicAppListing(entry);
  const { data: products = [] } = useProducts({ surface: 'products' });

  if (isPending) {
    return (
      <div aria-busy="true" className="container space-y-6 py-12 text-foreground">
        <h1 className="sr-only">{t('common.loading')}</h1>
        <Skeleton.Box width={110} height={110} borderRadius={24} />
        <Skeleton.Box width="60%" height={40} />
        <Skeleton.Box width="100%" height={16} />
      </div>
    );
  }

  if (!product) {
    const missing = errorStatus(error) === 404;
    const title = missing ? 'App not found' : 'App details unavailable';
    return (
      <div className="container space-y-6 py-16 text-foreground">
        <SEO title={title} description={title} canonicalPath={`/apps/${name}`} noIndex={missing} />
        <h1 className="text-3xl font-semibold">{title}</h1>
        {!missing && <Button onClick={() => void refetch()}>Try again</Button>}
        <p>
          <Link to="/apps/" className="oxy-link">
            Browse every app
          </Link>
        </p>
      </div>
    );
  }

  const id = product.productId;
  const category = categoryLabel(product);
  const categorySlug = categoryKey(product);
  const related = catalogueEntries(products)
    .filter(
      (item) =>
        item.productId !== id &&
        item.name !== product.name &&
        item.lifecycle === 'live' &&
        categoryKey(item) === categorySlug,
    )
    .slice(0, 6);
  const live =
    id === 'pay'
      ? products.find((item) => item.productId === 'peable')?.lifecycle === 'live'
      : product.lifecycle === 'live';
  const { primary, secondary } = appActions(product);
  const actions = [primary];
  if (secondary && secondary.href.replace(/\/+$/, '') !== primary.href.replace(/\/+$/, '')) {
    actions.push(secondary);
  }
  const repo = getStaticChangelog().repos.find(
    (item) => item.name.toLowerCase() === id || item.displayName.toLowerCase() === id,
  );
  const repoUrl = repo ? `https://github.com/${repo.owner || 'OxyHQ'}/${repo.name}` : null;
  const release =
    repo &&
    getStaticChangelog().entries.find(
      (entry) =>
        entry.repoName === repo.name &&
        entry.repoOwner === repo.owner &&
        // Alia also publishes SDK and CLI packages out of the app repository.
        (id !== 'alia' || entry.tagName.startsWith('android-')),
    );
  const summary = product.description;
  const tagline = subtitle(product);
  // The hero is the page's first prominent use of each brand name.
  const [heroName, heroTagline] = markBrand('Oxy', ...markBrand('Mention', product.name, tagline));
  const hasPreview = SCREENSHOTS[id] || appSocialImage(`/apps/${id}`);

  return (
    <div className="container divide-y divide-border/60 pb-12 text-foreground [&>section]:py-8">
      <SEO
        title={`${product.name}, ${category || 'Oxy'}`}
        description={appSeoDescription(product)}
        canonicalPath={`/apps/${id}`}
        ogImage={APP_CARD_IMAGES[`/apps/${id}`]}
      />
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: product.name,
          description: summary || product.tagline,
          applicationCategory: category || undefined,
          url: `https://oxy.so/apps/${id}/`,
          publisher: OXY_ORGANIZATION_REF,
        }}
      />
      <header className="pt-6 pb-8">
        <Link
          to="/apps/"
          className="mb-6 inline-flex min-h-10 items-center gap-1 font-medium text-primary-text hover:underline"
        >
          <RiArrowLeftSLine width={20} height={20} fill="currentColor" aria-hidden /> Apps
        </Link>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-5 gap-y-4 sm:gap-x-8">
          <div className="size-[clamp(5rem,22vw,10rem)] text-4xl sm:row-span-2">
            <AppIcon product={product} />
          </div>
          <div className="sm:self-end">
            <h1 className="text-balance text-3xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-4xl">
              {heroName}
            </h1>
            {tagline && (
              <p className="mt-1 max-w-3xl text-pretty text-muted-foreground sm:text-xl">
                {heroTagline}
              </p>
            )}
          </div>
          <div className="col-span-full flex flex-wrap items-center gap-x-4 gap-y-2 sm:col-span-1 sm:self-start">
            {actions.map(({ href, label }, index) => {
              const external = href.startsWith('https://');
              if (href === '/' || (!external && !/^\/(?!\/)/.test(href))) return null;
              return (
                <Button
                  key={href}
                  responsive
                  variant={index === 0 ? 'primary' : 'outline'}
                  href={href}
                  data-catalogue-link=""
                  className="shadow-sm"
                  {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                >
                  {label}
                </Button>
              );
            })}
            <AppShare name={product.name} />
          </div>
        </div>
      </header>

      <dl className="flex divide-x divide-border/60 overflow-x-auto py-5 text-center [overflow-wrap:anywhere] [&>div]:min-w-32 [&>div]:flex-1 [&>div]:px-3 [&_dt]:mb-1 [&_dt]:text-xs [&_dt]:font-semibold [&_dt]:uppercase [&_dt]:tracking-wide [&_dt]:text-muted-foreground [&_dd]:font-medium">
        <div>
          <dt>Availability</dt>
          <dd>{live ? 'Live' : 'In development'}</dd>
        </div>
        {category && (
          <div>
            <dt>Category</dt>
            <dd>
              <Link
                to={`/apps/?category=${encodeURIComponent(categorySlug)}`}
                className="hover:underline"
              >
                {category}
              </Link>
            </dd>
          </div>
        )}
        <div>
          <dt>Developer</dt>
          <dd>
            <Link to="/company/" className="hover:underline">
              Oxy
            </Link>
          </dd>
        </div>
        {(id === 'allo' || id === 'inbox') && (
          <div>
            <dt>Platforms</dt>
            <dd>Web, Android</dd>
          </div>
        )}
        {repoUrl && (
          <div>
            <dt>Source</dt>
            <dd>
              <a href={repoUrl} className="hover:underline">
                GitHub
              </a>
            </dd>
          </div>
        )}
      </dl>

      {hasPreview && (
        <section>
          <ProductPreview product={product} />
        </section>
      )}
      {summary && summary !== tagline && (
        <section>
          <h2 className="mb-3 text-2xl font-semibold tracking-tight">About {product.name}</h2>
          <p className="max-w-3xl text-lg leading-relaxed">{summary}</p>
        </section>
      )}

      {release && repoUrl && (
        <section>
          <h2 className="mb-3 text-2xl font-semibold tracking-tight">Version history</h2>
          <a className="font-medium text-primary-text hover:underline" href={release.htmlUrl}>
            {release.tagName.startsWith('android-v')
              ? `Android ${release.tagName.slice('android-v'.length)}`
              : release.title}
          </a>
          <p className="mt-2 text-sm text-muted-foreground">
            <time dateTime={release.date}>{release.date.slice(0, 10)}</time>
          </p>
          <a className="oxy-link mt-2" href={`${repoUrl}/releases`}>
            All releases
          </a>
        </section>
      )}
      <section>
        <h2 className="mb-4 text-2xl font-semibold tracking-tight">Information</h2>
        <div className="flex flex-wrap gap-x-7 gap-y-3 font-medium text-primary-text [&>a:hover]:underline">
          <Link to="/transparency/legal/privacy/">Privacy policy</Link>
          <Link to="/help/">App support</Link>
          {product.showOnStatus && <Link to="/status/">Service status</Link>}
        </div>
      </section>
      {related.length > 0 && (
        <section>
          <h2 className="mb-3 text-2xl font-semibold tracking-tight">You might also like</h2>
          <div className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <AppCard key={item.productId} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
