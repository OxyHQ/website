import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { useQuery } from '@tanstack/react-query';
import { formatCurrency, formatInteger } from '@oxy.so/bloom/locale';
import {
  FAIRCOIN_EXPLORER_URL,
  fetchExplorerPrice,
  fetchExplorerStats,
} from '../../../api/faircoin-explorer';
import { useFairCoinCopy, useFairCoinHref } from '../copy';
import { Link } from '../../../lib/navigation';

/** Public explorer data; never replace an unavailable quote with zero. */
export default function ExplorerStats({
  ctaHref,
  ctaLabel,
}: {
  ctaHref?: string;
  ctaLabel?: string;
} = {}) {
  const { stats: copy, formatLocale } = useFairCoinCopy();
  const href = useFairCoinHref();
  const compact = new Intl.NumberFormat(formatLocale, {
    notation: 'compact',
    maximumFractionDigits: 2,
  });
  const price = useQuery({
    queryKey: ['faircoin-explorer-price'],
    queryFn: ({ signal }) => fetchExplorerPrice(signal),
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: 1,
  });
  const network = useQuery({
    queryKey: ['faircoin-network-stats'],
    queryFn: fetchExplorerStats,
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 1,
  });
  const quote = price.data;
  const stats = network.data;
  const change = quote?.price != null ? quote.change24h : null;
  const figures = [
    {
      label: copy.price,
      value:
        quote?.price != null
          ? formatCurrency(quote.price, 'USD', formatLocale, { minimum: 2, maximum: 6 })
          : price.isPending
            ? '…'
            : copy.unavailable,
      detail:
        price.isError && quote?.price != null
          ? copy.lastQuote
          : change != null
            ? `${change > 0 ? '+' : ''}${change.toFixed(2)}% · 24h`
            : copy.marketPrice,
      href: FAIRCOIN_EXPLORER_URL,
      title: undefined,
    },
    {
      label: copy.circulation,
      value: stats
        ? compact.format(stats.circulatingSupply)
        : network.isPending
          ? '…'
          : copy.unavailable,
      detail: network.isError && stats ? copy.lastSnapshot : copy.nativeSupply,
      href: `${FAIRCOIN_EXPLORER_URL}/stats`,
      title: stats ? `${formatInteger(stats.circulatingSupply, formatLocale)} FAIR` : undefined,
    },
    {
      label: copy.latestBlock,
      value: stats
        ? formatInteger(stats.blockHeight, formatLocale)
        : network.isPending
          ? '…'
          : copy.unavailable,
      detail: network.isError && stats ? copy.lastSnapshot : copy.mainnet,
      href: `${FAIRCOIN_EXPLORER_URL}/stats`,
      title: undefined,
    },
  ];
  // The landing grid ends in a wallet tile. Wallet has its own download action below the figures.
  const tiles = !ctaHref;
  const focus = 'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring';
  const square = `flex min-h-full w-full aspect-square flex-col justify-between rounded-[16%] p-[8%] sm:p-[9%] [container-type:inline-size] ${focus}`;
  return (
    <>
      <ul
        className={
          tiles
            ? 'grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4 lg:gap-5'
            : 'grid gap-10 sm:grid-cols-3 sm:gap-5'
        }
      >
        {figures.map(({ label, value, detail, href, title }) => (
          <li key={label} className="min-w-0">
            <a
              href={href}
              title={title}
              className={
                tiles
                  ? `${square} group gap-1 sm:gap-2 border border-border transition-colors hover:border-foreground/60`
                  : `${focus} group flex flex-col items-start gap-2 [container-type:inline-size] sm:items-center sm:text-center`
              }
            >
              <span
                className={`underline-offset-4 group-hover:underline ${
                  tiles
                    ? 'order-last text-[clamp(.8125rem,6cqi,1.125rem)] leading-label tracking-[-.025em]'
                    : 'inline-flex items-center gap-2 text-body-lg leading-label'
                }`}
              >
                {label}
                {!tiles && (
                  <RiArrowRightUpLine
                    aria-hidden
                    width={17}
                    height={17}
                    fill="currentColor"
                    style={{ flexShrink: 0 }}
                  />
                )}
              </span>
              <span className={tiles ? 'flex flex-col gap-1 sm:gap-3' : 'contents'}>
                <span
                  className={`font-display font-medium leading-title tracking-[-.035em] tabular-nums [overflow-wrap:anywhere] ${
                    tiles
                      ? ''
                      : value === copy.unavailable
                        ? 'text-balance text-subtitle text-muted-foreground'
                        : 'text-balance text-[length:min(var(--text-section),15cqi)] text-primary'
                  }`}
                  style={
                    tiles
                      ? { fontSize: `clamp(.875rem, min(17cqi, 165cqi / ${value.length}), 3rem)` }
                      : undefined
                  }
                >
                  {value}
                </span>
                <span
                  className={`text-muted-foreground ${tiles ? 'text-[clamp(.75rem,5cqi,.875rem)] leading-label [overflow-wrap:anywhere]' : 'text-balance text-caption'}`}
                >
                  {detail}
                </span>
              </span>
            </a>
          </li>
        ))}
        {tiles && (
          <li>
            <Link
              to={href('/wallet/')}
              className={`${square} faircoin-editorial-green bg-ring text-primary-foreground motion-safe:transition-transform motion-safe:hover:scale-[.98]`}
            >
              <span className="font-display text-[clamp(1.25rem,17cqi,2.5rem)] leading-title tracking-[-.03em]">
                {ctaLabel ?? copy.cta}
              </span>
              <span className="size-[min(28cqi,3.75rem)] [&>svg]:size-full" aria-hidden>
                <RiArrowRightLine width={60} height={60} fill="currentColor" />
              </span>
            </Link>
          </li>
        )}
      </ul>
      <div
        className={
          tiles
            ? 'mt-6'
            : 'mt-12 flex flex-col-reverse items-start justify-between gap-6 md:mt-16 md:flex-row md:items-center'
        }
      >
        <p
          className={`text-pretty text-muted-foreground ${tiles ? 'text-xs leading-relaxed' : 'max-w-prose text-sm'}`}
        >
          <a href={FAIRCOIN_EXPLORER_URL} className="underline underline-offset-4">
            FairCoin Explorer
          </a>
          {` · ${copy.source}`}
          {quote?.updatedAt && quote.price != null && (
            <>
              {' '}
              {price.isError ? copy.lastQuoteAt : copy.quoteUpdated}{' '}
              <time dateTime={quote.updatedAt}>
                {new Date(quote.updatedAt).toLocaleString(formatLocale, {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                  timeZone: 'UTC',
                  timeZoneName: 'short',
                })}
              </time>
              .
            </>
          )}
        </p>
        {ctaHref && (
          <a
            href={ctaHref}
            className={`${focus} inline-flex shrink-0 items-center justify-center gap-3 rounded-full bg-primary px-6 py-3.5 text-base font-medium leading-label text-primary-foreground transition-colors hover:bg-foreground`}
          >
            {ctaLabel ?? copy.cta}
            <RiArrowRightUpLine aria-hidden width={20} height={20} fill="currentColor" />
          </a>
        )}
      </div>
    </>
  );
}
