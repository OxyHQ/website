import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import PageShell from '../components/layout/PageShell';
import Button from '../components/ui/Button';
import { Link } from '../lib/navigation';
import AvailabilityBadge from '../components/ai/platform/AvailabilityBadge';
import StudioStory, { StudioPrint } from '../components/enterprise/StudioStory';
import { useTranslation } from '../lib/i18n';
import { markBrand } from '../lib/trademark';
import { ctaIntentFor, isPubliclyListable } from '../lib/ai/availability';
import { enterpriseHubIntro, enterpriseServices } from '../data/ai/enterprise';
import '../styles/ai-platform.css';
import '../styles/enterprise.css';

export default function EnterprisePage() {
  const { t } = useTranslation();
  const [heroTitle, heroLead] = markBrand(
    'Oxy',
    t('enterprisePage.heroTitle'),
    enterpriseHubIntro.body,
  );
  return (
    <PageShell
      seo={{
        title: t('enterprisePage.seoTitle'),
        description: t('enterprisePage.seoDescription'),
        canonicalPath: '/enterprise',
      }}
      mainClassName="ai-platform flex-1"
    >
      <section className="container ai-intro ai-split studio-intro">
        <div>
          <h1 className="oxy-display">{heroTitle}</h1>
          <p className="ai-lead">{heroLead}</p>
          <div className="ai-actions">
            <Button href="/contact/sales" responsive>
              {t('ai.cta.talkToSales')}
            </Button>
            <Button href="#services" variant="outline" responsive>
              {t('enterprisePage.servicesHeading')}
            </Button>
          </div>
        </div>
        <div className="studio-editions" aria-hidden="true">
          <StudioPrint />
          <StudioPrint />
          <StudioPrint />
        </div>
      </section>

      <StudioStory />

      <section id="services" className="ai-band bg-surface">
        <div className="container ai-split">
          <h2 className="ai-title self-start">{t('enterprisePage.servicesHeading')}</h2>
          <ul className="divide-y divide-border">
            {enterpriseServices
              .filter((service) => isPubliclyListable(service.availability))
              .map((service) => {
                const intent = ctaIntentFor(service.availability);
                const sales = intent === 'request_access' && service.salesInterest;
                return (
                  <li key={service.key} className="py-8 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <h3 className="text-heading-responsive-sm">
                        <Link to={service.href} className="ai-link">
                          {service.name}{' '}
                          <RiArrowRightLine
                            aria-hidden
                            width={20}
                            height={20}
                            fill="currentColor"
                          />
                        </Link>
                      </h3>
                      <AvailabilityBadge availability={service.availability} />
                    </div>
                    <p className="mt-3 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground md:text-lg">
                      {service.description}
                    </p>
                    {sales && (
                      <Link to={`/contact/sales?interest=${sales}`} className="ai-link mt-2">
                        {t('ai.cta.requestAccess')}
                        <span className="sr-only">{` · ${service.name}`}</span>
                      </Link>
                    )}
                  </li>
                );
              })}
          </ul>
        </div>
      </section>
      <section className="container ai-split ai-band">
        <h2 className="ai-title">{t('enterprisePage.contactHeading')}</h2>
        <div>
          <p className="ai-lead">{t('enterprisePage.contactBody')}</p>
          <div className="ai-actions">
            <Button href="/contact/sales">{t('ai.cta.talkToSales')}</Button>
            <Link to={enterpriseHubIntro.businessLinkHref} className="ai-link">
              {enterpriseHubIntro.businessLinkLabel}
            </Link>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
