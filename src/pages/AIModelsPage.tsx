import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link } from '../lib/navigation';
import ModelIdGuide from '../components/ai/platform/ModelIdGuide';
import AvailabilityBadge from '../components/ai/platform/AvailabilityBadge';
import FaqSection from '../components/sections/FaqSection';
import { OXY_INFERENCE_AVAILABILITY } from '../data/ai/taxonomy';
import { inferenceConcepts } from '../data/ai/inference';
import '../styles/ai-platform.css';
import PageShell from '../components/layout/PageShell';
import Button from '../components/ui/Button';
import ModelCard from '../components/ai/platform/ModelCard';
import ModelFilters from '../components/ai/platform/ModelFilters';
import {
  applyFilters,
  filtersFromSearchParams,
  filtersToSearchParams,
  type ModelFilterState,
} from '../lib/ai/modelFilters';
import { CatalogFreshness } from '../components/ai/platform/CatalogNotice';
import { useTranslation } from '../lib/i18n';
import { useCatalog } from '../lib/ai/useCatalog';
import { entriesForListing } from '../lib/ai/catalog';
import { isCatalogUnpublished } from '../lib/ai/snapshot';

/**
 * `/ai/models` — the public catalogue.
 *
 * The list renders from the build-time snapshot on the FIRST render, so the page
 * never shows a spinner or an empty state it is about to contradict; the live
 * refresh replaces it only when it returns something better. Filtering is
 * client-side over that same list: the catalogue is small enough that paginating
 * it would cost more in crawlability than it saves in bytes.
 *
 * `useSearchParams` comes straight from react-router here rather than through
 * `src/lib/navigation`: that module normalises the trailing slash on link
 * TARGETS, and this only ever rewrites the query string of the current URL.
 */
export default function AIModelsPage() {
  const { t } = useTranslation();
  const { catalog } = useCatalog();
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(() => filtersFromSearchParams(searchParams), [searchParams]);
  const entries = useMemo(
    () => applyFilters(catalog, entriesForListing(catalog), filters),
    [catalog, filters],
  );

  const onFiltersChange = useCallback(
    (next: ModelFilterState) => {
      // `replace` so twenty filter tweaks do not become twenty back-button
      // presses between the reader and the page they arrived from.
      setSearchParams(filtersToSearchParams(next), { replace: true });
    },
    [setSearchParams],
  );

  const unpublished = isCatalogUnpublished(catalog);

  return (
    <PageShell
      seo={{
        title: t('ai.models.seoTitle'),
        description: t('ai.models.seoDescription'),
        canonicalPath: '/ai/models',
      }}
      mainClassName="ai-platform flex-1"
    >
      <section className={`container ai-split ${unpublished ? 'ai-intro' : 'py-16'}`}>
        <div>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <Link to="/ai" className="ai-link">
              {t('ai.heroEyebrow')}
            </Link>
            <AvailabilityBadge availability={OXY_INFERENCE_AVAILABILITY} />
          </div>
          <h1 className="oxy-display">{t('ai.models.heading')}</h1>
          <p className="ai-lead">{t(unpublished ? 'ai.models.emptyTitle' : 'ai.models.lead')}</p>
          <CatalogFreshness catalog={catalog} />
          <div className="ai-actions">
            {unpublished && (
              <Button href="/contact/sales?interest=oxy_inference">
                {t('ai.cta.requestAccess')}
              </Button>
            )}
            <Button href="/ai/inference#quickstart" variant={unpublished ? 'outline' : 'primary'}>
              {t('ai.cta.readQuickstart')}
            </Button>
            <Link to="/ai/pricing" className="ai-link">
              {t('ai.cta.viewPricing')}
            </Link>
          </div>
        </div>
        <ModelIdGuide />
      </section>
      {!unpublished && (
        <section className="ai-band bg-surface">
          <div className="container">
            <h2 className="sr-only">{t('ai.sections.models')}</h2>
            <ModelFilters
              catalog={catalog}
              value={filters}
              onChange={onFiltersChange}
              resultCount={entries.length}
            />
            {entries.length === 0 ? (
              <p className="mt-8 rounded-2xl bg-card p-8 text-center text-muted-foreground">
                {t('ai.models.noMatches')}
              </p>
            ) : (
              <ul className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {entries.map((entry) => (
                  <li key={entry.id}>
                    <ModelCard catalog={catalog} entry={entry} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
      <FaqSection
        title={t('ai.inference.conceptsHeading')}
        className="transparency-resources-theme ai-band bg-[color-mix(in_srgb,var(--primary)_8%,var(--background))]"
        description={
          <Link to="/ai/trust" className="ai-link">
            {t('ai.trust.seoTitle')}
          </Link>
        }
        items={inferenceConcepts.map(({ term, definition }) => ({
          question: term,
          answer: definition,
        }))}
      />
    </PageShell>
  );
}
