import { useState } from 'react';
import { appDetailPath } from '../../data/consolidatedApps';
import { Link } from '../../lib/navigation';
import { resolveProductLogoUrl, type ProductRecord } from '../../api/hooks';
import { useTranslation } from '../../lib/i18n';
import { previewIcon, subtitle } from './catalogue';

export function AppIcon({ product }: { product: ProductRecord }) {
  const [failed, setFailed] = useState('');
  // The public API joins Atlas listings. The CMS preview lacks the join.
  const source =
    resolveProductLogoUrl(product) || (product.appIconUrl === undefined && previewIcon(product));
  const logo = source && source !== failed ? source : undefined;
  // Preserve the original artwork on a contrasting plate in both themes.
  const backing =
    logo && /^\/images\/apps\/faircoin(?:-wallet)?\.svg/.test(logo)
      ? 'bg-foreground dark:bg-background'
      : 'bg-background dark:bg-foreground';
  const fit = product.productId === 'kaana' ? 'object-contain' : 'object-cover';
  return (
    <span
      className={`grid size-full place-items-center overflow-hidden rounded-[23%] ring-1 ring-foreground/10 ${logo ? backing : 'bg-background'}`}
      aria-hidden
    >
      {logo ? (
        <img
          src={logo}
          alt=""
          className={`block size-full min-h-0 min-w-0 ${logo === '/images/apps/oxy-ai.svg' ? 'object-contain p-[7%]' : fit}`}
          decoding="async"
          onError={() => setFailed(logo)}
        />
      ) : (
        <span className="font-display text-[1.5em] leading-none text-primary-text">
          {product.name.charAt(0).toUpperCase()}
        </span>
      )}
    </span>
  );
}

export default function AppCard({ product }: { product: ProductRecord }) {
  const { t } = useTranslation();
  return (
    <Link
      to={appDetailPath(product.productId)}
      className="group flex min-w-0 items-center gap-3 rounded-xl px-1 py-3 hover:bg-surface/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      <span className="size-14 shrink-0">
        <AppIcon product={product} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold tracking-tight">{product.name}</span>
        <span className="block truncate text-sm text-muted-foreground">
          {product.lifecycle !== 'live' ? 'In development' : subtitle(product)}
        </span>
      </span>
      <span className="rounded-full bg-surface px-4 py-1.5 text-sm font-semibold text-primary-text group-hover:bg-primary group-hover:text-primary-foreground">
        {t('common.explore')}
      </span>
    </Link>
  );
}
