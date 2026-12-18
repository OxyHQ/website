import { useLayoutEffect, useRef, useState } from 'react';
import { useMediaQuery } from '../hooks/useMediaQuery';
import HomePrinciples from '../components/homepage/HomePrinciples';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import SEO from '../components/SEO';
import CommonsAppSection from '../components/homepage/CommonsAppSection';
import HomeHero from '../components/homepage/HomeHero';
import HomeUpdates from '../components/homepage/HomeUpdates';
import FaqSection, { FAQ_SURFACE } from '../components/sections/FaqSection';
import HomeInvitation from '../components/homepage/HomeInvitation';
import '../styles/landing.css';
import HomeApps from '../components/homepage/HomeApps';
import { useSceneAnchor } from '../hooks/useSceneAnchor';
import { useTranslation } from '../lib/i18n';

export default function HomePage({ archived = false }: { archived?: boolean }) {
  const { t } = useTranslation();
  const page = useSceneAnchor<HTMLElement>();
  // Keep the scroll distance stable when a phone hides
  // its browser controls. Measure the same small viewport used by the CSS.
  const ruler = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia?.('(min-height: 38rem)').matches,
  );
  const moving = useMediaQuery('(prefers-reduced-motion: no-preference)') && room;
  useLayoutEffect(() => {
    const element = ruler.current;
    if (!element) return;
    const measure = () => setRoom(element.offsetHeight === 0);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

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
        <div className="home-viewport-shortfall" ref={ruler} aria-hidden="true" />
        <HomeHero />
        <HomeApps moving={moving} withPreview={!archived} />
        <HomePrinciples moving={moving} />
        <CommonsAppSection feature />
        <HomeUpdates />
        <FaqSection
          id="home-faq"
          staticTitle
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
        <HomeInvitation />
      </main>
      <Footer hideTopDivider />
    </>
  );
}
