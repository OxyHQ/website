import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { RiBugLine } from '@oxy.so/bloom/icons/RiBugLine';
import { RiCodeLine } from '@oxy.so/bloom/icons/RiCodeLine';
import { RiHandHeartLine } from '@oxy.so/bloom/icons/RiHandHeartLine';
import { RiTeamLine } from '@oxy.so/bloom/icons/RiTeamLine';
import PageSection from '../components/layout/PageSection';
import SectionHeading from '../components/layout/SectionHeading';
import HomePrinciples from '../components/homepage/HomePrinciples';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import SEO from '../components/SEO';
import CommonsAppSection from '../components/homepage/CommonsAppSection';
import HomeHero from '../components/homepage/HomeHero';
import PressStrip from '../components/press/PressStrip';
import FaqSection from '../components/sections/FaqSection';
import { usePage, type PageSection as CmsSection } from '../api/hooks';
import '../styles/landing.css';
import { lazy, Suspense } from 'react';
import { useLocation } from 'react-router-dom';
import HomeApps, { ProductList } from '../components/homepage/HomeApps';
import { Link } from '../lib/navigation';
import { useTranslation } from '../lib/i18n';

const HomeAppsReview =
  import.meta.env.DEV && !import.meta.env.SSR
    ? lazy(() => import('../components/homepage/HomeAppsReview'))
    : null;

/**
 * Pulls a heading, subheading or content string out of a Page document's
 * `sections` array. Returns the provided fallback when the section is missing
 * or the target field is empty. Mirrors the NewsroomPage helper — kept local
 * so each page can own its fallback set without a cross-page import.
 */
function pageHeading(sections: CmsSection[] | undefined, type: string, fallback: string): string {
  return sections?.find((s) => s.type === type)?.heading || fallback;
}

function pageContent(sections: CmsSection[] | undefined, type: string, fallback: string): string {
  return sections?.find((s) => s.type === type)?.content || fallback;
}

const BUILD_FOR_EVERYONE_LINKS: Array<{ key: string; href: string; external?: boolean }> = [
  { key: 'home.buildLinkNewsroom', href: '/newsroom' },
  { key: 'home.buildLinkDocs', href: '/developers/docs' },
  { key: 'home.buildLinkCode', href: 'https://github.com/OxyHQ', external: true },
  { key: 'home.buildLinkTeam', href: '/company/team' },
];

const BUILD_FOR_EVERYONE_LINK_CLASSES = [
  'bg-[color-mix(in_srgb,var(--background)_88%,var(--primary))] text-foreground',
  'bg-[color-mix(in_srgb,var(--background)_84%,var(--primary))] text-foreground',
  'bg-[color-mix(in_srgb,var(--background)_80%,var(--primary))] text-foreground',
  'bg-secondary text-secondary-foreground',
] as const;

function BuildForEveryoneSection() {
  const { t, locale } = useTranslation();
  const { data: pageData } = usePage('home');
  const sections = pageData?.sections;
  // Heading is stored as a single string with a pipe separator so the CMS can
  // drive line-breaks at the exact point used by the current layout. Fall
  // back to the pre-CMS two-line split when nothing has been published yet.
  const headingFallback = `${t('home.allInOneHeadingLine1')}|${t('home.allInOneHeadingLine2')}`;
  const headingRaw =
    locale === 'en' ? pageHeading(sections, 'all-in-one', headingFallback) : headingFallback;
  const [headingLine1, headingLine2] = headingRaw.includes('|')
    ? headingRaw.split('|', 2)
    : [headingRaw, ''];
  const body =
    locale === 'en'
      ? pageContent(sections, 'all-in-one', t('home.allInOneBody'))
      : t('home.allInOneBody');

  return (
    <PageSection
      id="build-for-everyone"
      className="build-theme scroll-mt-[var(--site-header-height)] bg-[color-mix(in_srgb,var(--primary)_10%,var(--background))]"
      innerClassName="grid items-start gap-10 lg:grid-cols-2 lg:gap-16"
    >
      <SectionHeading
        title={
          <>
            {headingLine1}
            {headingLine2 && (
              <>
                <br />
                {headingLine2}
              </>
            )}
          </>
        }
        description={body}
      />
      <ul className="flex flex-col gap-2">
        {BUILD_FOR_EVERYONE_LINKS.map((link, index) => {
          const rowClass = `group flex items-center justify-between gap-4 rounded-full px-5 py-3 font-display text-xl font-[450] transition-[filter] duration-200 hover:brightness-110 ${BUILD_FOR_EVERYONE_LINK_CLASSES[index]}`;
          const arrow = (
            <span
              className="inline-flex shrink-0 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
              aria-hidden="true"
            >
              <RiArrowRightUpLine width={20} height={20} fill="currentColor" />
            </span>
          );
          return (
            <li key={link.key}>
              {link.external ? (
                <a href={link.href} target="_blank" rel="noreferrer" className={rowClass}>
                  <span>{t(link.key)}</span>
                  {arrow}
                </a>
              ) : (
                <Link to={link.href} className={rowClass}>
                  <span>{t(link.key)}</span>
                  {arrow}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </PageSection>
  );
}

function PartnershipSection() {
  const { t } = useTranslation();
  const paths = [
    { text: t('home.partnershipBugs'), href: '/features', Icon: RiBugLine },
    { text: t('home.partnershipContribute'), href: 'https://github.com/OxyHQ', Icon: RiCodeLine },
    { text: t('home.partnershipVolunteer'), href: '/initiative', Icon: RiTeamLine },
    { text: t('home.partnershipCta'), href: '/sustain', Icon: RiHandHeartLine },
  ];
  return (
    <PageSection innerClassName="grid gap-10 lg:grid-cols-2 lg:gap-16">
      <SectionHeading
        title={t('home.partnershipTitle')}
        description={t('home.partnershipDescription')}
      />
      <ul className="divide-y divide-border">
        {paths.map(({ text, href, Icon }) => (
          <li key={href}>
            <Link
              to={href}
              className="group flex min-h-16 items-center gap-4 py-5 text-lg font-medium leading-snug hover:text-primary-text focus-visible:outline-2 focus-visible:outline-ring md:text-xl"
            >
              <span className="shrink-0 text-primary-text">
                <Icon width={24} height={24} fill="currentColor" aria-hidden />
              </span>
              <span className="grow">{text}</span>
              <span className="shrink-0 motion-safe:transition-transform motion-safe:group-hover:-translate-y-1">
                <RiArrowRightUpLine width={20} height={20} fill="currentColor" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </PageSection>
  );
}

export default function HomePage({ archived = false }: { archived?: boolean }) {
  const { t } = useTranslation();
  const { search } = useLocation();
  const compareApps = HomeAppsReview && !archived && new URLSearchParams(search).has('apps');
  const homeFaqs = [
    { question: t('home.faq1Question'), answer: t('home.faq1Answer') },
    { question: t('home.faq2Question'), answer: t('home.faq2Answer') },
    { question: t('home.faq3Question'), answer: t('home.faq3Answer') },
    { question: t('home.faq4Question'), answer: t('home.faq4Answer') },
    { question: t('home.faq5Question'), answer: t('home.faq5Answer') },
    { question: t('home.faq6Question'), answer: t('home.faq6Answer') },
    { question: t('home.faq7Question'), answer: t('home.faq7Answer') },
    { question: t('home.faq8Question'), answer: t('home.faq8Answer') },
    { question: t('home.faq9Question'), answer: t('home.faq9Answer') },
    { question: t('home.faq10Question'), answer: t('home.faq10Answer') },
    { question: t('home.faq11Question'), answer: t('home.faq11Answer') },
    { question: t('home.faq12Question'), answer: t('home.faq12Answer') },
  ];
  return (
    <>
      <SEO
        title={t('home.seoTitle')}
        description={t('home.seoDescription')}
        canonicalPath={archived ? '/old/' : '/'}
        noIndex={archived}
      />
      {/* The hero's top band is the page's own background, so the bar writes
          in the page's ink rather than the light type a dark hero takes. */}
      <Navbar transparent transparentOn="light" />
      <main className="oxy-landing">
        <HomeHero />
        <PressStrip />
        <BuildForEveryoneSection />
        {HomeAppsReview && compareApps ? (
          <Suspense fallback={<HomeApps />}>
            <HomeAppsReview />
          </Suspense>
        ) : (
          <HomeApps>
            <ProductList withPhotos={!archived} />
          </HomeApps>
        )}
        <HomePrinciples />
        <PartnershipSection />
        <FaqSection
          title={t('home.faqHeading')}
          groups={[
            {
              title: t('home.faqGroupAbout'),
              items: [homeFaqs[0], homeFaqs[2], homeFaqs[3]],
            },
            {
              title: t('home.faqGroupControl'),
              items: [homeFaqs[4], homeFaqs[6], homeFaqs[7]],
            },
            {
              title: t('home.faqGroupProducts'),
              items: [homeFaqs[1], homeFaqs[8], homeFaqs[9]],
            },
            {
              title: t('home.faqGroupCommunity'),
              items: [homeFaqs[5], homeFaqs[10], homeFaqs[11]],
            },
          ]}
          className="faq-theme flex min-h-[100svh] items-center bg-[color-mix(in_srgb,var(--primary)_8%,var(--background))]"
        />
        <CommonsAppSection />
      </main>
      <Footer hideTopDivider />
    </>
  );
}
