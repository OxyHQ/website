import { useId } from 'react';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import PageShell from '../components/layout/PageShell';
import StructuredData from '../components/StructuredData';
import { OXY_ORGANIZATION_REF } from '../lib/structuredData';
import Button from '../components/ui/Button';
import AiSection from '../components/ai/platform/AiSection';
import AvailabilityBadge from '../components/ai/platform/AvailabilityBadge';
import FaqSection from '../components/sections/FaqSection';
import { useTranslation } from '../lib/i18n';
import { Link } from '../lib/navigation';
import { ctaIntentFor, isPubliclyListable } from '../lib/ai/availability';
import { enterpriseInferenceCapabilities, enterpriseUndefinedTerms } from '../data/ai/enterprise';
import { aiServices, OXY_INFERENCE_AVAILABILITY } from '../data/ai/taxonomy';
import { infrastructureTiers } from '../data/ai/landing';
import '../styles/ai-platform.css';
import '../styles/ai-review.css';

// One bundle splitting into three paths, following the thread motif on /ai.
const strands = Array.from({ length: 81 }, (_, index) => {
  const y = index - 40;
  const offset = (index % 27) - 13;
  const group = Math.floor(index / 27) - 1;
  return {
    y,
    d: `M12 ${240 + y * 2.5} C245 ${240 - y * 7}, 270 ${240 + group * 235 - offset * 8}, 580 ${240 + group * 155 + offset * 4}`,
  };
});

function InferencePaths() {
  const gradient = useId();
  return (
    <svg viewBox="0 0 600 480" aria-hidden="true" className="ai-inference-paths">
      <defs>
        <linearGradient id={gradient} x1="0%" x2="100%" y1="0%" y2="0%">
          <stop stopColor="var(--chart-5)" />
          <stop offset=".45" stopColor="var(--primary)" />
          <stop offset="1" stopColor="var(--chart-6)" />
        </linearGradient>
      </defs>
      <g fill="none" stroke={`url(#${gradient})`} strokeWidth="1.8" strokeLinecap="round">
        {strands.map(({ y, d }) => (
          <path key={y} d={d} pathLength="100" />
        ))}
      </g>
    </svg>
  );
}

const tiers = infrastructureTiers.flatMap((tier) => {
  const serviceKey = tier.key === 'routed' ? 'oxy-inference' : `${tier.key}-inference`;
  const service = aiServices.find((item) => item.key === serviceKey);
  if (!service || !isPubliclyListable(service.availability)) return [];
  const intent = ctaIntentFor(service.availability);
  const sales = intent === 'request_access' && service.salesInterest;
  return [{ ...tier, availability: service.availability, sales }];
});

export default function AIEnterprisePage() {
  const { t } = useTranslation();
  return (
    <PageShell
      seo={{
        title: t('ai.enterprise.seoTitle'),
        description: t('ai.enterprise.seoDescription'),
        canonicalPath: '/ai/enterprise',
      }}
      mainClassName="ai-platform flex-1"
    >
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@type': 'Service',
          name: 'Oxy AI for organizations',
          serviceType: 'Managed and dedicated inference',
          description: t('ai.enterprise.seoDescription'),
          provider: OXY_ORGANIZATION_REF,
          // No `offers`: managed and dedicated capacity is priced per agreement,
          // and an offer node here would advertise a price that does not exist.
        }}
      />
      <section className="container ai-split ai-intro">
        <div>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <Link to="/ai" className="ai-link">
              {t('ai.enterprise.heroEyebrow')}
            </Link>
            <AvailabilityBadge availability={OXY_INFERENCE_AVAILABILITY} />
          </div>
          <h1 className="oxy-display">{t('ai.enterprise.heroTitle')}</h1>
          <p className="ai-lead">{t('ai.enterprise.heroSubtitle')}</p>
          <div className="ai-actions">
            <Button href="/contact/sales?interest=oxy_inference" responsive>
              {t('ai.cta.talkToSales')}
            </Button>
            <Link to="/ai/trust" className="ai-link">
              {t('ai.trust.seoTitle')}
            </Link>
          </div>
        </div>
        <InferencePaths />
      </section>

      <AiSection
        id="deployments"
        heading={t('ai.sections.infrastructure')}
        className="ai-directory bg-surface"
      >
        <div className="divide-y divide-border">
          {tiers.map((tier, index) => (
            <article key={tier.key} id={tier.key} className="py-8 first:pt-0 last:pb-0">
              <div className="mb-4 flex items-center gap-4">
                <span className="font-display text-xl text-primary-text" aria-hidden="true">
                  0{index + 1}
                </span>
                <AvailabilityBadge availability={tier.availability} />
              </div>
              <h3 className="text-heading-responsive-sm">{tier.title}</h3>
              <p className="mt-3 max-w-prose text-pretty text-base leading-relaxed md:text-lg">
                {tier.description}
              </p>
              {tier.sales && (
                <Link to={`/contact/sales?interest=${tier.sales}`} className="ai-link mt-3">
                  {t('ai.cta.requestEvaluation')}
                  <span className="sr-only">{` · ${tier.title}`}</span>
                  <RiArrowRightLine aria-hidden width={18} height={18} fill="currentColor" />
                </Link>
              )}
            </article>
          ))}
        </div>
      </AiSection>

      <FaqSection
        id="capabilities"
        title={t('ai.enterprise.capabilitiesHeading')}
        className="transparency-resources-theme ai-policy-links"
        description={
          <Link className="ai-link" to="/ai/pricing">
            {t('ai.cta.viewPricing')}{' '}
            <RiArrowRightLine aria-hidden width={18} height={18} fill="currentColor" />
          </Link>
        }
        groups={[
          {
            items: enterpriseInferenceCapabilities.map((item) => ({
              question: item.title,
              answer: item.description,
            })),
          },
          {
            id: 'not-published',
            title: enterpriseUndefinedTerms.heading,
            content: <p className="p-6 text-lg leading-relaxed">{enterpriseUndefinedTerms.body}</p>,
          },
        ]}
      />
      <AiSection
        id="evaluation"
        heading={t('ai.enterprise.evaluationHeading')}
        description={t('ai.enterprise.evaluationBody')}
        className="ai-directory"
      >
        <div className="ai-actions">
          <Button href="/contact/sales?interest=oxy_inference">{t('ai.cta.talkToSales')}</Button>
          <Link to="/enterprise" className="ai-link">
            {t('enterprisePage.seoTitle')}
          </Link>
        </div>
      </AiSection>
    </PageShell>
  );
}
