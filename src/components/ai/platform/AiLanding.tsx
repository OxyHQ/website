import { useId } from 'react';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useTranslation } from '../../../lib/i18n';
import { Link } from '../../../lib/navigation';
import Button from '../../ui/Button';
import AgentInterfaceSection from '../../bloom/AgentInterfaceSection';
import RecentNewsSection from '../../newsroom/RecentNewsSection';
import FaqSection from '../../sections/FaqSection';
import AvailabilityBadge from './AvailabilityBadge';
import ServiceCard from './ServiceCard';
import CodeSampleTabs from './CodeSampleTabs';
import ModelCard from './ModelCard';
import { CatalogFreshness } from './CatalogNotice';
import { useCatalog } from '../../../lib/ai/useCatalog';
import { entriesForListing } from '../../../lib/ai/catalog';
import { aiServices, OXY_INFERENCE_AVAILABILITY, consoleLinks } from '../../../data/ai/taxonomy';
import { quickstartSamples } from '../../../data/ai/quickstart';
import { routingCapabilities, trustSummary } from '../../../data/ai/landing';
import { researchCtaHref } from '../../../data/ai/research';
import { ctaIntentFor, isPubliclyListable } from '../../../lib/ai/availability';
import '../../../styles/ai-platform.css';

// Three folds in one continuous ring. Scroll turns the group as a single layer.
const threads = Array.from({ length: 111 }, (_, i) => {
  const angle = (360 * i) / 111;
  return {
    angle,
    x: 151 + 14 * Math.cos((3 * angle * Math.PI) / 180),
  };
});

function ThreadRing() {
  const id = useId();
  return (
    <svg aria-hidden="true" viewBox="-275 -275 550 550" className="ai-thread-ring">
      <defs>
        <linearGradient id={id} x1="0%" x2="100%" y1="0%" y2="70%">
          <stop stopColor="var(--chart-5)" />
          <stop offset=".38" stopColor="var(--primary)" />
          <stop offset=".72" stopColor="var(--chart-6)" />
          <stop offset="1" stopColor="var(--vivid)" />
        </linearGradient>
      </defs>
      <g stroke={`url(#${id})`} strokeWidth="1.6" fill="none">
        {threads.map(({ angle, x }) => (
          <ellipse
            key={angle}
            cx={x}
            cy="0"
            rx="95"
            ry="35"
            transform={`rotate(${angle}) rotate(${1.5 * angle + 16} 160 0)`}
          />
        ))}
      </g>
    </svg>
  );
}

const selfServe = ctaIntentFor(OXY_INFERENCE_AVAILABILITY) === 'start_building';
const services = aiServices.filter((service) => isPubliclyListable(service.availability));
const products = services.filter((service) => service.audience === 'people');
const hosting = services.filter((service) => service.audience === 'organizations');
const futureModels = services.find((service) => service.key === 'alia-models');

export default function AiLanding() {
  const { t } = useTranslation();
  const { catalog } = useCatalog();
  const entries = entriesForListing(catalog).slice(0, 3);

  return (
    <div className="ai-platform">
      <section className="container ai-split ai-intro">
        <div>
          <h1 className="oxy-display">{t('ai.heroEyebrow')}</h1>
          <p className="ai-lead">{t('ai.heroSubtitle')}</p>
          <div className="ai-actions">
            <Button href="/ai/inference" responsive>
              {t('ai.inference.heroEyebrow')}
            </Button>
            <Button
              href={entries.length ? '/ai/models' : '/ai/pricing'}
              variant="outline"
              responsive
            >
              {t(entries.length ? 'ai.cta.exploreModels' : 'ai.cta.viewPricing')}
            </Button>
          </div>
        </div>
        <ThreadRing />
      </section>

      <section id="products" className="ai-band bg-surface">
        <div id="services" className="container ai-split">
          <h2 className="ai-title">{t('ai.sections.products')}</h2>
          <div className="divide-y divide-border">
            {products.map((service) => (
              <ServiceCard key={service.key} service={service} />
            ))}
          </div>
        </div>
      </section>

      <section id="quickstart" className="ai-band">
        <div className="container ai-split">
          <div>
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <Link className="ai-link" to="/ai/inference">
                {t('ai.inference.heroEyebrow')}
                <RiArrowRightLine aria-hidden width={18} height={18} fill="currentColor" />
              </Link>
              <AvailabilityBadge availability={OXY_INFERENCE_AVAILABILITY} />
            </div>
            <h2 className="ai-title">{t('ai.quickstart.heading')}</h2>
            <p className="ai-lead">{t('ai.quickstart.description')}</p>
            <div className="ai-actions">
              <Button
                href={
                  selfServe
                    ? consoleLinks.createApplication
                    : '/contact/sales?interest=oxy_inference'
                }
              >
                {t(selfServe ? 'ai.cta.startBuilding' : 'ai.cta.requestAccess')}
              </Button>
              <Link className="ai-link" to="/ai/inference#quickstart">
                {t('ai.cta.readQuickstart')}
              </Link>
            </div>
          </div>
          <CodeSampleTabs
            className="ai-example"
            samples={quickstartSamples}
            caption={t('ai.quickstart.modelPlaceholderNote')}
          />
        </div>
      </section>

      <section id="models" className="ai-band bg-card">
        <div className="container">
          <div className="ai-split">
            <div>
              <h2 className="ai-title">{t('ai.models.heading')}</h2>
              <p className="ai-lead">
                {entries.length ? t('ai.models.lead') : t('ai.models.emptyTitle')}
              </p>
              <CatalogFreshness catalog={catalog} />
              <div id="pricing" className="ai-actions">
                <Button href="/ai/pricing">{t('ai.cta.viewPricing')}</Button>
                <Link to="/ai/models" className="ai-link">
                  {t(entries.length ? 'ai.cta.viewAllModels' : 'ai.models.heading')}
                </Link>
              </div>
            </div>
            {futureModels && <ServiceCard service={futureModels} />}
          </div>
          {entries.length > 0 && (
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {entries.map((entry) => (
                <ModelCard key={entry.id} catalog={catalog} entry={entry} />
              ))}
            </div>
          )}
        </div>
      </section>

      <AgentInterfaceSection presentation="presets" />

      <section id="enterprise" className="ai-band bg-surface">
        <div id="managed" className="container ai-split">
          <div>
            <h2 className="ai-title">{t('ai.sections.enterprise')}</h2>
            <div className="ai-actions">
              <Button href="/ai/enterprise">{t('ai.enterprise.seoTitle')}</Button>
              <Link className="ai-link" to="/contact/sales">
                {t('ai.cta.talkToSales')}
              </Link>
            </div>
          </div>
          <div className="divide-y divide-border">
            {hosting.map((service) => (
              <ServiceCard key={service.key} service={service} />
            ))}
          </div>
        </div>
      </section>

      <FaqSection
        id="routing"
        title={t('ai.sections.routing')}
        description={t('ai.routing.lead')}
        className="transparency-resources-theme ai-band bg-[color-mix(in_srgb,var(--primary)_8%,var(--background))]"
        groups={[
          ...(['implemented', 'planned'] as const).flatMap((state) => {
            const items = routingCapabilities
              .filter((item) => item.state === state)
              .map((item) => ({ question: item.title, answer: item.description }));
            return items.length ? [{ title: t(`ai.routing.${state}`), items }] : [];
          }),
          {
            id: 'trust',
            title: t('ai.sections.trust'),
            content: (
              <div className="space-y-4 p-6">
                <p>{trustSummary.oxyStatement}</p>
                <p>{trustSummary.routeStatement}</p>
                <Link className="ai-link" to="/ai/trust">
                  {t('ai.trust.seoTitle')}
                  <RiArrowRightLine aria-hidden width={18} height={18} fill="currentColor" />
                </Link>
              </div>
            ),
          },
        ]}
      />
      <div className="ai-band">
        <RecentNewsSection
          title={t('ai.sections.news')}
          linkText={t('common.viewAll')}
          search="AI"
          href="/newsroom"
        />
        <div className="container">
          <Link className="ai-link" to={researchCtaHref}>
            {t('home.researchTitle')}
            <RiArrowRightLine aria-hidden width={18} height={18} fill="currentColor" />
          </Link>
        </div>
      </div>
    </div>
  );
}
