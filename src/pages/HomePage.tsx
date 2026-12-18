import { RiBugLine } from '@oxy.so/bloom/icons/RiBugLine';
import { RiCodeLine } from '@oxy.so/bloom/icons/RiCodeLine';
import { RiHandHeartLine } from '@oxy.so/bloom/icons/RiHandHeartLine';
import { RiTeamLine } from '@oxy.so/bloom/icons/RiTeamLine';
import { RiBookOpenLine } from '@oxy.so/bloom/icons/RiBookOpenLine';
import HomePrinciples from '../components/homepage/HomePrinciples';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import SEO from '../components/SEO';
import CommonsAppSection from '../components/homepage/CommonsAppSection';
import HomeHero from '../components/homepage/HomeHero';
import HomeMission from '../components/homepage/HomeMission';
import HomeUpdates from '../components/homepage/HomeUpdates';
import FaqSection, { FAQ_SURFACE } from '../components/sections/FaqSection';
import { ResourceLinks } from '../components/sections/ResourceLinksSection';
import '../styles/landing.css';
import HomeApps from '../components/homepage/HomeApps';
import { useSceneAnchor } from '../hooks/useSceneAnchor';
import { useTranslation } from '../lib/i18n';

function PartnershipSection() {
  const { t } = useTranslation();
  const links = [
    { label: t('home.buildLinkDocs'), href: '/developers/docs/', icon: RiBookOpenLine },
    { label: t('home.partnershipBugs'), href: '/features', icon: RiBugLine },
    {
      label: t('home.partnershipContribute'),
      href: 'https://github.com/OxyHQ',
      icon: RiCodeLine,
      external: true,
    },
    { label: t('home.partnershipVolunteer'), href: '/initiative', icon: RiTeamLine },
    { label: t('home.partnershipCta'), href: '/sustain', icon: RiHandHeartLine },
  ];
  return (
    <FaqSection
      title={t('home.partnershipTitle')}
      description={t('home.partnershipDescription')}
      className={`home-band build-theme ${FAQ_SURFACE}`}
      groups={[{ content: <ResourceLinks links={links} /> }]}
    />
  );
}

export default function HomePage({ archived = false }: { archived?: boolean }) {
  const { t } = useTranslation();
  const page = useSceneAnchor<HTMLElement>();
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
      <main ref={page} className="oxy-landing">
        <HomeHero />
        <HomeMission />
        <HomeApps withPhotos={!archived} />
        <HomePrinciples />
        <HomeUpdates />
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
          className={`home-band faq-theme ${FAQ_SURFACE}`}
        />
        <CommonsAppSection />
      </main>
      <Footer hideTopDivider />
    </>
  );
}
