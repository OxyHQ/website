import { useRef } from 'react';
import { useInView } from 'framer-motion';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useJobs, useProducts } from '../api/hooks';
import { CompanyOpening, FounderQuote } from '../components/company/CompanyStory';
import CompanyHistory from '../components/company/CompanyHistory';
import PageShell from '../components/layout/PageShell';
import ResourceLinksSection from '../components/sections/ResourceLinksSection';
import RollingNumber from '../components/ui/RollingNumber';
import { getStaticChangelog } from '../content/changelog-loader';
import { useTranslation } from '../lib/i18n';
import { Link } from '../lib/navigation';

function MissionSection() {
  const { t } = useTranslation();
  const ref = useRef<HTMLUListElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });
  const { data: products } = useProducts({ surface: 'products' });
  const { data: jobs } = useJobs();
  const { repos } = getStaticChangelog();
  // The catalogue can include several listings for the same product.
  // With no response keep the link usable without claiming a figure.
  const figures = [
    { value: 1, label: 'Identity across Oxy', href: '/commons/' },
    {
      value:
        products && new Set(products.map((product) => product.name.trim()).filter(Boolean)).size,
      label: 'Products in the catalogue',
      href: '/apps/',
    },
    { value: repos.length, label: 'Repositories tracked', href: '/changelog/' },
    {
      value: jobs?.length,
      label: t('company.openRolesHeading'),
      href: '/company/careers/#open-positions',
    },
  ];

  return (
    <section id="our-mission" className="bg-surface">
      <div className="container company-chapter">
        <div>
          <h2 className="text-heading-responsive-lg text-balance">How Oxy works</h2>
          <p className="mt-(--oxy-heading-gap) text-body-xl text-muted-foreground text-pretty">
            You keep your identity on your device. You can read the code behind our apps and take
            your data with you if you leave.
          </p>
          <p className="mt-4 text-body-lg text-muted-foreground text-pretty">
            Paid plans, hosting and support help fund the work. We don’t sell personal data or run
            ads.
          </p>
          <Link className="company-link mt-4" to="/transparency/business/">
            {t('nav.howBusinessWorks')}
            <RiArrowRightLine aria-hidden width={19} height={19} fill="currentColor" />
          </Link>
        </div>
        <ul ref={ref} className="company-figures">
          {figures.map(({ value, label, href }) => (
            <li key={href}>
              <Link to={href}>
                <div className="text-section font-medium tabular-nums" aria-hidden>
                  {value == null ? '—' : <RollingNumber value={String(value)} active={inView} />}
                </div>
                <span className="inline-flex items-center gap-2 text-pretty">
                  {value != null && <span className="sr-only">{value} </span>}
                  {label}
                  <RiArrowRightLine width={17} height={17} fill="currentColor" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Resources() {
  const { t } = useTranslation();
  return (
    <ResourceLinksSection
      id="resources"
      className="company-resources-theme"
      title="Explore Oxy"
      groups={[
        {
          title: t('nav.transparencyCenter'),
          links: [
            { href: '/transparency/charter/', label: t('nav.foundingCharter') },
            { href: '/transparency/influence/', label: 'Influence and Responsibility' },
            { href: '/transparency/manifesto/', label: t('nav.manifesto') },
            { href: '/transparency/business/', label: t('nav.howBusinessWorks') },
            { href: '/transparency/', label: t('nav.transparencyCenter') },
          ],
        },
        {
          title: 'People and projects',
          links: [
            { href: '/company/team/', label: t('home.buildLinkTeam') },
            { href: '/initiative/', label: t('nav.initiative') },
            { href: '/newsroom/', label: t('nav.newsroom') },
            { href: 'https://github.com/OxyHQ', label: t('home.buildLinkCode'), external: true },
          ],
        },
      ]}
    />
  );
}

export default function CompanyPage() {
  const { t } = useTranslation();
  return (
    <PageShell
      seo={{
        title: t('company.seoTitle'),
        description: t('company.seoDescription'),
        canonicalPath: '/company',
      }}
      className="company-theme bg-background text-foreground"
      mainClassName="company-story"
    >
      <CompanyOpening
        title={t('home.faqGroupAbout')}
        introduction="Oxy began in 2011 with a twelve-year-old building a social network. Today, one account connects apps for conversation, payments, music and more."
        shape="ripple"
        links={[
          { label: t('home.readManifesto'), to: '/transparency/manifesto/', shape: 'bloom' },
          { label: t('home.buildLinkTeam'), to: '/company/team/', shape: 'heart' },
        ]}
      />
      <MissionSection />
      <FounderQuote />
      <CompanyHistory />
      <Resources />
      <section id="footer-cta" className="container py-(--story-space) text-center">
        <h2 className="text-section text-balance font-medium tracking-tight">
          {t('nav.buildWithUs')}
        </h2>
        <p className="mx-auto mt-(--oxy-heading-gap) max-w-lg text-pretty text-intro text-muted-foreground">
          {t('company.openRolesSubheading')}
        </p>
        <div className="oxy-actions justify-center">
          <Link className="company-primary" to="/company/careers/">
            {t('company.viewCareers')}
          </Link>
          <Link className="company-link" to="/transparency/charter/">
            {t('nav.foundingCharter')}
            <RiArrowRightLine width={19} height={19} fill="currentColor" aria-hidden />
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
