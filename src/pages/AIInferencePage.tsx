import { Link } from '../lib/navigation';
import FaqSection from '../components/sections/FaqSection';
import '../styles/ai-platform.css';
import PageShell from '../components/layout/PageShell';
import StructuredData from '../components/StructuredData';
import { OXY_ORGANIZATION_REF } from '../lib/structuredData';
import Button from '../components/ui/Button';
import AiSection from '../components/ai/platform/AiSection';
import AvailabilityBadge from '../components/ai/platform/AvailabilityBadge';
import CodeSampleTabs from '../components/ai/platform/CodeSampleTabs';

import { useTranslation } from '../lib/i18n';
import { ctaIntentFor } from '../lib/ai/availability';
import { OXY_INFERENCE_AVAILABILITY, INFERENCE_API_BASE, consoleLinks } from '../data/ai/taxonomy';
import { advancedSamples, quickstartSamples, CREDENTIAL_ENV_VAR } from '../data/ai/quickstart';
import {
  gettingStartedSteps,
  inferenceCapabilities,
  inferenceConcepts,
  operationalTopics,
} from '../data/ai/inference';

/**
 * `/ai/inference` — the service page a technical evaluator reads before asking
 * for access.
 *
 * Everything a reader needs to judge the service is static text and static
 * code: nothing on this page waits for a fetch, so it is complete on first
 * render and cannot show a half-loaded answer to "can this serve my workload".
 * The only dynamic thing an inference page could offer is a live model list, and
 * that belongs on `/ai/models`, where an empty catalogue can be explained rather
 * than implied.
 */
export default function AIInferencePage() {
  const { t } = useTranslation();
  const intent = ctaIntentFor(OXY_INFERENCE_AVAILABILITY);
  const primaryHref =
    intent === 'start_building'
      ? consoleLinks.createApplication
      : '/contact/sales?interest=oxy_inference';
  const primaryLabel =
    intent === 'start_building' ? t('ai.cta.startBuilding') : t('ai.cta.requestAccess');

  return (
    <PageShell
      seo={{
        title: t('ai.inference.seoTitle'),
        description: t('ai.inference.seoDescription'),
        canonicalPath: '/ai/inference',
      }}
      mainClassName="ai-platform flex-1"
    >
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@type': 'Service',
          name: 'Oxy Inference',
          serviceType: 'Inference API',
          description: t('ai.inference.seoDescription'),
          url: 'https://oxy.so/ai/inference/',
          provider: OXY_ORGANIZATION_REF,
        }}
      />
      <section id="quickstart" className="container ai-split ai-intro">
        <div>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <Link to="/ai" className="ai-link">
              {t('ai.heroEyebrow')}
            </Link>
            <AvailabilityBadge availability={OXY_INFERENCE_AVAILABILITY} />
          </div>
          <h1 className="oxy-display">{t('ai.inference.heroEyebrow')}</h1>
          <p className="ai-lead">{t('ai.quickstart.description')}</p>
          <div className="ai-actions">
            <Button responsive href={primaryHref}>
              {primaryLabel}
            </Button>
            <Button responsive href="/ai/pricing" variant="outline">
              {t('ai.cta.viewPricing')}
            </Button>
          </div>
          <Link className="ai-link mt-4" to="/ai/models">
            {t('ai.cta.exploreModels')}
          </Link>
        </div>
        <CodeSampleTabs
          className="ai-example"
          samples={quickstartSamples}
          caption={t('ai.quickstart.modelPlaceholderNote')}
        />
      </section>
      <AiSection id="start" heading={t('ai.inference.startHeading')} className="bg-surface">
        <ol lang="en" className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {gettingStartedSteps.map((step, index) => (
            <li key={step.title}>
              <span aria-hidden="true" className="font-display text-4xl text-primary-text">
                0{index + 1}
              </span>
              <h3 className="mt-4 text-xl font-medium">{step.title}</h3>
              <p className="mt-2 text-pretty text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
        <div className="ai-actions">
          <Button href={consoleLinks.root} variant="inverse">
            {t('ai.cta.openConsole')}
          </Button>
          <code className="text-sm">{INFERENCE_API_BASE}</code>
        </div>
      </AiSection>
      <section className="container ai-band ai-split">
        <div>
          <h2 className="ai-title">{t('ai.quickstart.advancedHeading')}</h2>
          <p lang="en" className="ai-lead">
            Store your credential in the{' '}
            <code className="font-mono text-base">{CREDENTIAL_ENV_VAR}</code> environment variable
            before running these examples.
          </p>
        </div>
        <CodeSampleTabs className="ai-example" samples={advancedSamples} />
      </section>
      <AiSection
        id="capabilities"
        heading={t('ai.inference.capabilitiesHeading')}
        className="bg-card"
      >
        <ul className="grid gap-x-12 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
          {inferenceCapabilities.map((capability) => (
            <li key={capability.key}>
              <AvailabilityBadge availability={capability.availability} />
              <h3 lang="en" className="mt-3 text-xl font-medium">
                {capability.title}
              </h3>
              <p lang="en" className="mt-2 text-pretty text-muted-foreground">
                {capability.description}
              </p>
            </li>
          ))}
        </ul>
      </AiSection>
      <FaqSection
        id="operations"
        title={t('ai.inference.operationsHeading')}
        className="transparency-resources-theme ai-band bg-[color-mix(in_srgb,var(--primary)_8%,var(--background))]"
        description={
          <div className="flex flex-wrap gap-x-6">
            <Link to="/ai/trust" className="ai-link">
              {t('ai.trust.seoTitle')}
            </Link>
            <Link to="/contact/sales" className="ai-link">
              {t('ai.cta.talkToSales')}
            </Link>
          </div>
        }
        groups={[
          {
            items: operationalTopics.map(({ title, body }) => ({ question: title, answer: body })),
          },
          {
            id: 'concepts',
            title: t('ai.inference.conceptsHeading'),
            items: inferenceConcepts.map(({ term, definition }) => ({
              question: term,
              answer: definition,
            })),
          },
        ]}
      />
    </PageShell>
  );
}
