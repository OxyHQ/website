import { Button } from '@oxy.so/bloom/button';
import { formatCompactNumber, formatNumber } from '@oxy.so/bloom/locale';
import { useFairCoinStats } from '../../../api/hooks';
import { FAIRCOIN_EXPLORER_URL } from '../../../api/faircoin-explorer';
import { isFairCoinHost } from '../../../lib/host';
import { useTranslation } from '../../../lib/i18n';
import { Link } from '../../../lib/navigation';
import { BrandScope } from '../../../theme/BrandScope';
import { PARTICIPATION_GUTTER, useParticipationHref } from '../participation/shared';

/** Short forms above a thousand; below it, decimals still mean something. */
function formatStat(value: number, decimals: number): string {
  if (Math.abs(value) >= 1000) return formatCompactNumber(value, 'en-US');
  return formatNumber(value, 'en-US', { maximumFractionDigits: decimals });
}

/**
 * Local exchange and the live health of the network behind it. Like the
 * participation chapter that follows, it scrolls in normal document flow and
 * stays out of the phone and magnetic-scroll timelines.
 */
export default function LocalStoresChapter() {
  const { t } = useTranslation();
  const href = useParticipationHref();
  // REST plus WebSocket, so the figures move while the page is open. Null until
  // the first answer, and in the prerendered document.
  const stats = useFairCoinStats();
  const figures = [
    {
      label: t('faircoinStores.network'),
      value: stats && formatStat(stats.networkHashPs / 1000, 0),
    },
    { label: t('faircoinStores.peers'), value: stats && formatStat(stats.connections, 0) },
    { label: t('faircoinStores.difficulty'), value: stats && formatStat(stats.difficulty, 4) },
  ];
  const className = `faircoin-editorial ${PARTICIPATION_GUTTER} relative bg-card py-20 text-foreground lg:py-32`;
  return (
    <BrandScope className={className}>
      <section
        id="local-stores"
        data-static-section-tone="light"
        aria-labelledby="local-stores-title"
        className={className}
      >
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-6">
          <img
            src="/images/landing/faircoin-store.avif"
            alt=""
            width={1640}
            height={924}
            loading="lazy"
            decoding="async"
            className="h-auto w-full rounded-[32px] lg:col-span-6"
          />
          <div className="space-y-8 lg:col-span-5 lg:col-start-8">
            <h2
              id="local-stores-title"
              className="text-balance text-[length:calc(var(--landing-type)*1.75)] font-normal leading-[1.1] tracking-[-.03em] min-[760px]:text-[length:calc(var(--landing-type)*2)] lg:text-[length:calc(var(--landing-type)*2.5)]"
            >
              {t('faircoinStores.title')}
            </h2>
            <p className="text-[length:var(--landing-type)] leading-[1.4] tracking-[-.025em] min-[760px]:text-[length:calc(var(--landing-type)*1.125)]">
              {t('faircoinStores.body')}
            </p>
            <div className="flex flex-wrap items-start gap-4">
              <Button asChild appearance="solid" size="lg">
                <Link to={href('/buy/')}>{t('faircoinStores.buy')}</Link>
              </Button>
              <Button asChild appearance="outline" tone="neutral" size="lg">
                <a href={FAIRCOIN_EXPLORER_URL}>{t('faircoinStores.explorer')}</a>
              </Button>
              {/* On fairco.in this would link the page to its own site. */}
              {!isFairCoinHost() && (
                <Button asChild appearance="outline" tone="neutral" size="lg">
                  <a href="https://fairco.in">
                    {t('faircoinStores.learnMore')}
                    <span className="sr-only">: {t('faircoinStores.title')}</span>
                  </a>
                </Button>
              )}
            </div>
          </div>
        </div>
        <dl className="mt-12 grid grid-cols-1 gap-6 border-t border-border pt-8 min-[480px]:grid-cols-3 lg:mt-20">
          {figures.map((figure) => (
            <div key={figure.label} className="flex flex-col-reverse gap-2">
              <dt className="text-sm text-muted-foreground">{figure.label}</dt>
              <dd className="text-4xl leading-tight tracking-[-.04em] tabular-nums lg:text-5xl">
                {figure.value ?? '—'}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </BrandScope>
  );
}
