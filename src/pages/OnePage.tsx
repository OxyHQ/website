import { useTheme } from '@oxy.so/bloom/theme';
import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import PageShell from '../components/layout/PageShell';
import StructuredData from '../components/StructuredData';
import PricingFaqSection from '../components/pricing/PricingFaqSection';
import PriceScheduleSection from '../components/pricing/PriceScheduleSection';
import PricingPathsSection from '../components/pricing/PricingPathsSection';
import OnePlansSection, { type PlanAudience } from '../components/pricing/OnePlansSection';
import PricingSubNav from '../components/pricing/PricingSubNav';
import { AnimatedTitle } from '../components/ui/AnimatedTitle';
import { DEFAULT_LOCALE, useTranslation } from '../lib/i18n';
import { localeFromPath } from '../lib/i18n/locale-preference';
import { buildLocalizedSeoUrl } from '../lib/seoUrl';
import {
  OXY_ONE_AUDIENCE_THEMES,
  OXY_ONE_PERSONAL_PLANS,
  type PersonalPlanMode,
} from '../data/pricing';

const ONE_ORIGIN = 'https://oxy.so';
const ONE_PRODUCT_IMAGE = `${ONE_ORIGIN}/images/social/oxy.jpg`;

export default function OnePage() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  // Canonical URLs follow the address, not a stored or browser language.
  const urlLocale = localeFromPath(pathname) ?? DEFAULT_LOCALE;
  const pageUrl = buildLocalizedSeoUrl(ONE_ORIGIN, '/one/', urlLocale, DEFAULT_LOCALE);
  const { isDark } = useTheme();
  const [audience, setAudience] = useState<PlanAudience>('personal');
  const [personalMode, setPersonalMode] = useState<PersonalPlanMode>('individual');
  const selectAudience = (next: PlanAudience) => {
    setAudience(next);
    requestAnimationFrame(() => {
      document.getElementById('pricing-panel')?.scrollIntoView({
        block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      });
    });
  };

  return (
    <PageShell
      seo={{
        title: t('pricing.oneSeoTitle'),
        description: t('one.seoDescription'),
        canonicalPath: '/one/',
      }}
      className={`group/pricing ${OXY_ONE_AUDIENCE_THEMES[audience]} bg-background text-foreground [timeline-scope:--pricing-hero]`}
      mainClassName="bg-[color-mix(in_srgb,var(--primary)_8%,var(--background))]"
      navbar={
        <Navbar transparent mergePricingSubheader transparentOn={isDark ? 'dark' : 'light'} />
      }
    >
      <section
        aria-labelledby="pricing-hero-title"
        className="relative flex min-h-[calc(100svh-60px)] items-end pt-[calc(var(--site-header-occlusion-bottom)+80px)] pb-16 sm:pb-24 [view-timeline-name:--pricing-hero] [view-timeline-axis:block] [view-timeline-inset:var(--site-header-height)_0px]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -bottom-[60px]"
        >
          <img
            src="/images/pricing/oxy-one-hero.png"
            alt=""
            fetchPriority="high"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,color-mix(in_srgb,var(--background)_75%,transparent)_0%,color-mix(in_srgb,var(--background)_15%,transparent)_30%,color-mix(in_srgb,var(--background)_85%,transparent)_72%,var(--background)_100%)]" />
        </div>
        <div id="pricing-hero-title" className="container relative">
          <div className="max-w-3xl">
            <AnimatedTitle as="h1" className="text-page tracking-tight">
              {t('one.oneH1')}
            </AnimatedTitle>
            <p className="mt-6 max-w-xl text-pretty text-xl leading-relaxed sm:text-2xl">
              {t('one.heroTitle')}
            </p>
            <p className="mt-3 text-lg leading-relaxed text-muted-foreground">{t('one.lead')}</p>
          </div>
        </div>
      </section>
      <PricingSubNav value={audience} onChange={selectAudience} />
      <div
        id="pricing-panel"
        role="tabpanel"
        aria-labelledby={`pricing-tab-${audience}`}
        className="relative scroll-mt-[calc(var(--site-header-height)+60px)] [--plans-anchor-offset:calc(var(--site-header-occlusion-bottom)+76px)]"
      >
        <OnePlansSection
          audience={audience}
          personalMode={personalMode}
          onPersonalModeChange={setPersonalMode}
        />
        <PricingFaqSection audience={audience} personalMode={personalMode} />
        <PricingPathsSection audience={audience} />
      </div>
      <PriceScheduleSection />

      {/* Structured data: BreadcrumbList and a Product with monthly Offers, in the page's language */}
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                {
                  '@type': 'ListItem',
                  position: 1,
                  name: 'Oxy',
                  item: buildLocalizedSeoUrl(ONE_ORIGIN, '/', urlLocale, DEFAULT_LOCALE),
                },
                {
                  '@type': 'ListItem',
                  position: 2,
                  name: t('pricing.seoTitle'),
                  item: buildLocalizedSeoUrl(ONE_ORIGIN, '/pricing/', urlLocale, DEFAULT_LOCALE),
                },
                {
                  '@type': 'ListItem',
                  position: 3,
                  name: 'Oxy One',
                  item: pageUrl,
                },
              ],
            } satisfies Record<string, unknown>,
            {
              '@context': 'https://schema.org',
              '@type': 'Product',
              name: 'Oxy One',
              description: t('one.seoDescription'),
              image: ONE_PRODUCT_IMAGE,
              brand: { '@type': 'Brand', name: 'Oxy' },
              url: pageUrl,
              offers: [
                ...['Go', 'Pro', 'Max', 'Ultra'].map((plan) => ({
                  '@type': 'Offer',
                  name: `Oxy One ${plan}`,
                  price: (
                    OXY_ONE_PERSONAL_PLANS[plan as keyof typeof OXY_ONE_PERSONAL_PLANS]
                      .monthlyPrice / 100
                  ).toString(),
                  priceCurrency: 'USD',
                  availability: 'https://schema.org/InStock',
                  url: `${pageUrl}#one-plan-${plan.toLowerCase()}`,
                })),
              ],
            } satisfies Record<string, unknown>,
          ],
        }}
      />
    </PageShell>
  );
}
