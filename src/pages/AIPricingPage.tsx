import PageShell from '../components/layout/PageShell';
import StructuredData from '../components/StructuredData';
import { OXY_ORGANIZATION_REF } from '../lib/structuredData';
import Button from '../components/ui/Button';
import AvailabilityBadge from '../components/ai/platform/AvailabilityBadge';
import CostEstimator from '../components/ai/platform/CostEstimator';
import { CatalogFreshness } from '../components/ai/platform/CatalogNotice';
import FaqSection from '../components/sections/FaqSection';
import { Link } from '../lib/navigation';
import { useTranslation } from '../lib/i18n';
import { useCatalog } from '../lib/ai/useCatalog';
import { entriesForListing, publisherName, type PublicCatalog } from '../lib/ai/catalog';
import { displayPrice, isPerMillionUnit, priceUnitLabelKey } from '../lib/ai/estimator';
import { modelPath } from '../lib/ai/modelId';
import { OXY_INFERENCE_AVAILABILITY, consoleLinks } from '../data/ai/taxonomy';
import { ctaIntentFor } from '../lib/ai/availability';
import '../styles/ai-platform.css';

/** Inference prices belong to the catalogue. App subscriptions belong to Oxy One. */
export default function AIPricingPage() {
  const { t } = useTranslation();
  const { catalog } = useCatalog();
  const published = catalog.entries.some((entry) => entry.prices.length > 0);
  const selfServe = ctaIntentFor(OXY_INFERENCE_AVAILABILITY) === 'start_building';

  return (
    <PageShell
      seo={{
        title: t('ai.pricing.seoTitle'),
        description: t('ai.pricing.seoDescription'),
        canonicalPath: '/ai/pricing',
      }}
      mainClassName="ai-platform flex-1"
    >
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@type': 'Service',
          name: 'Oxy Inference',
          serviceType: 'Inference API',
          description: t('ai.pricing.seoDescription'),
          url: 'https://oxy.so/ai/pricing/',
          provider: OXY_ORGANIZATION_REF,
        }}
      />

      <section className="container ai-split ai-intro">
        <div>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <Link className="ai-link" to="/ai">
              {t('ai.heroEyebrow')}
            </Link>
            <AvailabilityBadge availability={OXY_INFERENCE_AVAILABILITY} />
          </div>
          <h1 className="oxy-display">{t('ai.pricing.heading')}</h1>
          <p className="ai-lead">{t('ai.pricing.lead')}</p>
          {!published && (
            <p id="table" className="mt-4 max-w-md text-muted-foreground">
              {t('ai.pricing.estimatorEmpty')}
            </p>
          )}
          <div className="ai-actions">
            <Button
              href={selfServe ? consoleLinks.billing : '/contact/sales?interest=oxy_inference'}
              responsive
            >
              {selfServe ? t('ai.cta.openConsole') : t('ai.cta.requestAccess')}
            </Button>
            <Button variant="outline" href={published ? '#table' : '/ai/inference'} responsive>
              {published ? t('ai.pricing.tableHeading') : t('ai.inference.heroEyebrow')}
            </Button>
          </div>
          <Link className="ai-link mt-5 text-sm" to="/one">
            {t('ai.pricing.gemiesHandoffTitle')} {t('pricingHub.oneCta')}
          </Link>
        </div>
        <CostEstimator catalog={catalog} />
      </section>

      {published && <PriceTable catalog={catalog} />}

      <section className="ai-band bg-surface">
        <div className="container ai-split">
          <h2 className="ai-title">{t('ai.pricing.pathDedicated')}</h2>
          <div>
            <p className="max-w-xl text-lg leading-body">{t('ai.pricing.pathDedicatedBody')}</p>
            <div className="ai-actions">
              <Button href="/contact/sales?interest=dedicated_inference">
                {t('ai.cta.talkToSales')}
              </Button>
              <Link to="/ai/enterprise" className="ai-link">
                {t('ai.enterprise.seoTitle')}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <FaqSection
        title={t('pricingHub.faqTitle')}
        className="pricing-faq-theme ai-band bg-[color-mix(in_srgb,var(--primary)_8%,var(--background))]"
        items={[
          { question: t('ai.pricing.termsHeading'), answer: t('ai.pricing.termsBody') },
          {
            question: t('ai.pricing.gemiesHandoffTitle'),
            answer: (
              <>
                {t('ai.pricing.gemiesHandoffBody')}{' '}
                <Link className="ai-link" to="/one">
                  {t('pricingHub.oneCta')}
                </Link>
              </>
            ),
          },
          {
            question: t('ai.pricing.ecosystemHandoffTitle'),
            answer: (
              <>
                {t('ai.pricing.ecosystemHandoffBody')}{' '}
                <Link className="ai-link" to="/pricing">
                  {t('ai.pricing.ecosystemHandoffCta')}
                </Link>
              </>
            ),
          },
        ]}
      />
    </PageShell>
  );
}

// Each model has its own set of units and can have deployment-specific rates.
// Render exactly the published rows, including non-token units, at every width.
function PriceTable({ catalog }: { catalog: PublicCatalog }) {
  const { t } = useTranslation();
  return (
    <section className="ai-band bg-card" id="table">
      <div className="container">
        <h2 className="ai-title mb-4">{t('ai.pricing.tableHeading')}</h2>
        <CatalogFreshness catalog={catalog} />
        <div className="mt-12 divide-y divide-border">
          {entriesForListing(catalog)
            .filter((entry) => entry.prices.length > 0)
            .map((entry) => {
              const href = modelPath(entry.id);
              return (
                <article className="ai-split py-8" key={entry.id}>
                  <div>
                    <h3 className="text-heading-responsive-sm">
                      {href ? (
                        <Link className="ai-link" to={href}>
                          {entry.name}
                        </Link>
                      ) : (
                        entry.name
                      )}
                    </h3>
                    <p className="my-2 text-sm text-muted-foreground">
                      {publisherName(catalog, entry.publisherId)} · <bdi>{entry.id}</bdi>
                    </p>
                    {entry.kind === 'routing_profile' && <p>{t('ai.models.routingProfileNote')}</p>}
                    <AvailabilityBadge availability={entry.availability} />
                  </div>
                  <dl className="divide-y divide-border">
                    {entry.prices.map(({ unit, amountUsd, deploymentId }) => (
                      <div
                        className="flex flex-wrap items-baseline justify-between gap-x-3 py-3"
                        key={`${unit}:${deploymentId ?? ''}`}
                      >
                        <dt>
                          {t(priceUnitLabelKey(unit))}{' '}
                          {deploymentId && (
                            <bdi className="text-muted-foreground">{deploymentId}</bdi>
                          )}
                        </dt>
                        <dd className="tabular-nums">
                          <bdi>${displayPrice({ unit, amountUsd })}</bdi>{' '}
                          <span className="text-sm text-muted-foreground">
                            {isPerMillionUnit(unit)
                              ? t('ai.pricing.perMillion')
                              : t('ai.pricing.perUnit')}
                          </span>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </article>
              );
            })}
        </div>
      </div>
    </section>
  );
}
