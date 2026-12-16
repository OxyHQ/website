import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { Link } from '../lib/navigation';
import '../styles/ai-platform.css';
import ModelIdGuide from '../components/ai/platform/ModelIdGuide';
import { quickstartSamples } from '../data/ai/quickstart';
import PageShell from '../components/layout/PageShell';
import StructuredData from '../components/StructuredData';
import Button from '../components/ui/Button';
import AvailabilityBadge from '../components/ai/platform/AvailabilityBadge';
import CodeSampleTabs from '../components/ai/platform/CodeSampleTabs';
import { CatalogFreshness } from '../components/ai/platform/CatalogNotice';
import { useTranslation } from '../lib/i18n';
import { useCatalog } from '../lib/ai/useCatalog';
import { modelIdFromParams, modelPath } from '../lib/ai/modelId';
import { displayPrice, isPerMillionUnit, priceUnitLabelKey } from '../lib/ai/estimator';
import { ctaIntentFor, isPurchasable } from '../lib/ai/availability';
import { consoleLinks } from '../data/ai/taxonomy';
import {
  deploymentsForEntry,
  findEntry,
  publisherName,
  type CatalogEntry,
  type PublicCatalog,
} from '../lib/ai/catalog';

/**
 * `/ai/models/:publisher/:model` — one catalogue entry in full.
 *
 * Every block on this page renders only when the catalogue carries the fact it
 * describes. There is no "not specified" default and no inferred value: a model
 * with no published price shows a sentence saying the price is not published,
 * which is a different claim from "$0" and from an empty cell.
 */
export default function AIModelDetailPage() {
  const { t } = useTranslation();
  const { catalog } = useCatalog();
  const params = useParams<{ publisher: string; model: string }>();
  const id = modelIdFromParams(params.publisher ?? '', params.model ?? '');
  const entry = findEntry(catalog, id);

  if (!entry) return <NotInCatalogue id={id} />;

  const deployments = deploymentsForEntry(catalog, entry);
  const selfService = entry.commercial === 'public_payg' && isPurchasable(entry.availability);
  const preview =
    entry.availability === 'private_preview' ||
    (entry.commercial === 'private_preview' && isPurchasable(entry.availability));
  // Only hand out runnable code for text models. Unusual IDs still appear
  // verbatim on the page, but never get interpolated into a shell command.
  const showExample =
    entry.capabilities.includes('text') &&
    (isPurchasable(entry.availability) || preview) &&
    /^[a-zA-Z0-9_./:@~-]+$/.test(entry.id);
  const intent = ctaIntentFor(entry.availability);
  const publisher = publisherName(catalog, entry.publisherId);

  return (
    <PageShell
      seo={{
        title: `${entry.name} — ${publisher}`,
        description: entry.description.slice(0, 300),
        canonicalPath: modelPath(entry.id) ?? '/ai/models',
      }}
      mainClassName="ai-platform flex-1"
    >
      <ModelStructuredData catalog={catalog} entry={entry} />
      <section className="bg-surface">
        <div className={`container ai-band ${showExample ? 'ai-split' : ''}`}>
          <div>
            <Link to="/ai/models" className="ai-link mb-4">
              {t('ai.model.backToCatalogue')}
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-medium text-muted-foreground">
                {entry.kind === 'routing_profile'
                  ? t('ai.models.typeRoutingProfile')
                  : t('ai.models.typeModel')}
              </span>
              <AvailabilityBadge availability={entry.availability} />
            </div>
            <h1 className="ai-title mt-4">{entry.name}</h1>
            <p className="mt-2 text-muted-foreground">{publisher}</p>
            <p dir="ltr" className="mt-2 font-mono text-sm text-muted-foreground">
              <span className="sr-only">{t('ai.model.canonicalId')}: </span>
              {entry.id}
            </p>
            {entry.kind === 'routing_profile' && (
              <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
                {t('ai.models.routingProfileNote')}
              </p>
            )}
            <p className="mt-6 max-w-3xl text-pretty text-lg text-foreground/80">
              {entry.description}
            </p>

            {entry.deprecation && (
              <div className="mt-6 max-w-3xl rounded-2xl bg-card p-5" role="note">
                <p className="text-base text-foreground">{t('ai.model.deprecated')}</p>
                {entry.deprecation.sunsetAt && (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t('ai.model.sunset', { date: entry.deprecation.sunsetAt })}
                  </p>
                )}
                {entry.deprecation.replacementId && (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t('ai.model.replacement', { model: entry.deprecation.replacementId })}
                  </p>
                )}
                {entry.deprecation.note && (
                  <p className="mt-1 text-sm text-muted-foreground">{entry.deprecation.note}</p>
                )}
              </div>
            )}

            <div className="ai-actions">
              {selfService && (
                <Button href={consoleLinks.createCredential}>
                  {t(intent === 'try_beta' ? 'ai.cta.tryBeta' : 'ai.cta.startBuilding')}
                </Button>
              )}
              {preview && (
                <Button
                  href={`/contact/sales?interest=oxy_inference&model=${encodeURIComponent(entry.id)}`}
                >
                  {t('ai.cta.requestAccess')}
                </Button>
              )}
              {(preview ||
                selfService ||
                (entry.commercial === 'enterprise' && isPurchasable(entry.availability))) && (
                <Link to="/contact/sales?interest=dedicated_inference" className="ai-link">
                  {t('ai.cta.requestEvaluation')}
                </Link>
              )}
              {intent === 'see_replacement' &&
                entry.deprecation?.replacementId &&
                findEntry(catalog, entry.deprecation.replacementId) && (
                  <Link
                    to={modelPath(entry.deprecation.replacementId) ?? '/ai/models'}
                    className="ai-link"
                  >
                    {t('ai.cta.seeReplacement')}
                  </Link>
                )}
            </div>
            <div className="mt-4">
              <CatalogFreshness catalog={catalog} />
            </div>
          </div>
          {showExample && (
            <CodeSampleTabs
              className="ai-example"
              caption={t('ai.model.exampleHeading')}
              samples={quickstartSamples.map((sample) => ({
                ...sample,
                code: sample.code.replace('<publisher>/<model>', entry.id),
              }))}
            />
          )}
        </div>
      </section>

      <div className="container ai-band grid gap-12 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-20">
        <div className="flex min-w-0 flex-col gap-12">
          {entry.capabilities.length > 0 && (
            <Block heading={t('ai.model.capabilities')}>
              <ul className="flex flex-wrap gap-2">
                {entry.capabilities.map((capability) => (
                  <li
                    key={capability}
                    className="rounded-full bg-surface px-4 py-2 text-sm text-foreground"
                  >
                    {capability.replace(/_/g, ' ')}
                  </li>
                ))}
              </ul>
            </Block>
          )}

          {(entry.contextTokens !== undefined || entry.maxOutputTokens !== undefined) && (
            <Block heading={t('ai.model.limits')}>
              <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
                {entry.contextTokens !== undefined && (
                  <Row
                    label={t('ai.model.contextWindow')}
                    value={t('ai.model.tokens', { count: entry.contextTokens.toLocaleString() })}
                  />
                )}
                {entry.maxOutputTokens !== undefined && (
                  <Row
                    label={t('ai.model.maxOutput')}
                    value={t('ai.model.tokens', { count: entry.maxOutputTokens.toLocaleString() })}
                  />
                )}
              </dl>
            </Block>
          )}

          <Block heading={t('ai.model.revisions')}>
            {entry.revisions.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('ai.model.noRevisions')}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {entry.revisions.map((revision) => (
                  <li key={revision.id} className="flex flex-wrap items-center gap-3">
                    <code className="rounded bg-muted px-2 py-0.5 font-mono text-sm text-foreground">
                      {entry.id}@{revision.id}
                    </code>
                    <AvailabilityBadge availability={revision.availability} />
                    {revision.releasedAt && (
                      <span className="text-sm text-muted-foreground">{revision.releasedAt}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Block>

          <Block heading={t('ai.model.serving')}>
            {deployments.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('ai.model.noDeployments')}</p>
            ) : (
              <ul className="grid gap-6">
                {deployments.map(({ id, providerId, region, dataPolicy, availability }) => (
                  <li key={id} className="rounded-3xl bg-surface p-5 sm:p-7">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                      <code>{id}</code>
                      <AvailabilityBadge availability={availability} />
                    </div>
                    <dl>
                      <Row
                        label={t('ai.models.filterProvider')}
                        value={
                          catalog.providers.find((p) => p.id === providerId)?.name ?? providerId
                        }
                      />
                      <Row label={t('ai.models.filterRegion')} value={region} />
                      <Row
                        label={t('ai.model.retention')}
                        value={
                          t(`ai.model.retention${capitalise(dataPolicy.retention)}`) +
                          (dataPolicy.retentionWindowDays !== undefined
                            ? ` · ${dataPolicy.retentionWindowDays}d`
                            : '')
                        }
                      />
                      <Row
                        label={t('ai.model.training')}
                        value={t(`ai.model.training${trainingKey(dataPolicy.trainsOnContent)}`)}
                      />
                    </dl>
                    {dataPolicy.zeroRetentionAvailable && (
                      <p className="mt-3 text-sm text-success-text">
                        {t('ai.model.zeroRetention')}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Block>

          <Block heading={t('ai.model.pricing')}>
            {entry.prices.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('ai.model.noPricing')}</p>
            ) : (
              <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
                {entry.prices.map((price) => (
                  <Row
                    key={`${price.unit}-${price.deploymentId ?? 'any'}`}
                    label={[t(priceUnitLabelKey(price.unit)), price.deploymentId]
                      .filter(Boolean)
                      .join(' · ')}
                    value={`$${displayPrice(price)} ${
                      isPerMillionUnit(price.unit)
                        ? t('ai.pricing.perMillion')
                        : t('ai.pricing.perUnit')
                    }`}
                  />
                ))}
              </dl>
            )}
          </Block>

          {entry.limitations.length > 0 && (
            <Block heading={t('ai.model.knownLimitations')}>
              <ul className="list-disc ps-5 text-sm text-muted-foreground">
                {entry.limitations.map((limitation) => (
                  <li key={limitation}>{limitation}</li>
                ))}
              </ul>
            </Block>
          )}
        </div>
        <aside className="ai-detail-aside flex min-w-0 flex-col gap-5">
          <section>
            <h2 className="text-xl font-medium">{t('ai.model.dataPolicy')}</h2>
            <p className="mt-3 text-muted-foreground">
              Each serving route can have a different policy for retention and training.
            </p>
            <Link to="/ai/trust" className="ai-link mt-3">
              {t('ai.trust.seoTitle')}
            </Link>
          </section>
          {(entry.license || entry.attribution || entry.baseModelId) && (
            <section>
              <h2 className="text-xl font-medium">{t('ai.model.licence')}</h2>
              <dl className="mt-2 flex flex-col gap-2 text-sm">
                {entry.license && <Row label={t('ai.model.licence')} value={entry.license} />}
                {entry.attribution && (
                  <Row label={t('ai.model.attribution')} value={entry.attribution} />
                )}
                {entry.baseModelId && (
                  <Row label={t('ai.model.provenance')} value={entry.baseModelId} />
                )}
              </dl>
            </section>
          )}

          {(entry.modelCardUrl || entry.evaluationsUrl) && (
            <section>
              <h2 className="text-xl font-medium">{t('ai.model.modelCard')}</h2>
              <ul className="mt-2 flex flex-col gap-1 text-sm">
                {entry.modelCardUrl && (
                  <li>
                    <a
                      className="text-foreground underline underline-offset-4"
                      href={entry.modelCardUrl}
                      rel="noreferrer nofollow"
                    >
                      {t('ai.model.modelCard')}
                    </a>
                  </li>
                )}
                {entry.evaluationsUrl && (
                  <li>
                    <a
                      className="text-foreground underline underline-offset-4"
                      href={entry.evaluationsUrl}
                      rel="noreferrer nofollow"
                    >
                      {t('ai.model.evaluations')}
                    </a>
                  </li>
                )}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </PageShell>
  );
}

function NotInCatalogue({ id }: { id: string }) {
  const { t } = useTranslation();
  return (
    <PageShell
      seo={{
        title: t('ai.model.notFoundTitle'),
        description: t('ai.model.notFoundBody'),
        canonicalPath: '/ai/models',
        // A model that is not in the catalogue must not be indexed under its own
        // URL: the page is a correct answer to a wrong request, not a document.
        noIndex: true,
      }}
      mainClassName="ai-platform flex-1"
    >
      <section className="container ai-intro ai-split">
        <div className="flex flex-col items-start gap-5">
          <h1 className="ai-title">{t('ai.model.notFoundTitle')}</h1>
          <p className="max-w-xl text-muted-foreground">{t('ai.model.notFoundBody')}</p>
          <p className="font-mono text-sm text-muted-foreground">{id}</p>
          <Button href="/ai/models" variant="outline">
            {t('ai.model.backToCatalogue')}
          </Button>
        </div>
        <ModelIdGuide />
      </section>
    </PageShell>
  );
}

/**
 * `Product` with an `Offer` only where there is something to buy.
 *
 * A model in preview gets the product description and no offer at all, rather
 * than an offer priced at zero — a `price: "0"` placeholder is a statement that
 * the thing is free, and search engines read it as one.
 */
function ModelStructuredData({ catalog, entry }: { catalog: PublicCatalog; entry: CatalogEntry }) {
  const inputPrice = entry.prices.find(
    (price) => price.unit === 'input_token' && !price.deploymentId,
  );
  const offer =
    entry.commercial === 'public_payg' && isPurchasable(entry.availability) && inputPrice
      ? {
          offers: {
            '@type': 'Offer',
            price: inputPrice.amountUsd,
            priceCurrency: 'USD',
            description: 'Per 1M input tokens',
            availability: 'https://schema.org/InStock',
          },
        }
      : {};

  return (
    <StructuredData
      data={{
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: entry.name,
        sku: entry.id,
        description: entry.description,
        brand: { '@type': 'Brand', name: publisherName(catalog, entry.publisherId) },
        ...offer,
      }}
    />
  );
}

function Block({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-heading-responsive-sm">{heading}</h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-end text-foreground">{value}</dd>
    </div>
  );
}

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function trainingKey(value: string): string {
  if (value === 'opt_out_available') return 'OptOut';
  return capitalise(value);
}
