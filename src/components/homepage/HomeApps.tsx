import { lazy, Suspense, useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useTranslation } from '../../lib/i18n';
import { MENTION_SITE_URL } from '../../data/productSites';
import { Link } from '../../lib/navigation';
import { useLocalizedHref } from '../../lib/useLocalizedHref';
import { PhoneFrame } from '../brand/PhoneFrame';
import { featuredApps, moreApps } from './homeProducts';
import { activeChapter, chapters, tourTravel } from './homeAppTour';
import './HomeApps.css';

const AppScreens = lazy(() => import('./AppScreens'));
const allApps = [...featuredApps, ...moreApps];
type Product = (typeof allApps)[number];

function Mark({ app }: { app: Product }) {
  return (
    <span
      className={`home-product-icon${app.id === 'faircoin' ? ' dark faircoin-theme' : ''}`}
      data-product={app.id}
    >
      <img src={app.icon} width={80} height={80} loading="lazy" alt="" />
    </span>
  );
}

/**
 * Mention's own website, as a plain link (no `nofollow`): the product cards
 * above lead to Mention's page on oxy.so, and this leads to Mention itself, in
 * the reader's language on `/es/` and `/ca/`.
 */
function MentionSite() {
  const { t } = useTranslation();
  const localizedHref = useLocalizedHref();
  return (
    <p className="home-app-site">
      <span>{t('home.mentionWebsite')}</span> <a href={localizedHref(MENTION_SITE_URL)}>Mention</a>
    </p>
  );
}

function Progress({ timeline, index }: { timeline: MotionValue<number>; index: number }) {
  const { start, end } = chapters[index];
  const scaleX = useTransform(timeline, [start, end], [0, 1]);
  return (
    <span className="home-app-progress" aria-hidden="true">
      <motion.span style={{ scaleX }} />
    </span>
  );
}

function AppTour({ moving }: { moving: boolean }) {
  const { t } = useTranslation();
  const [manual, setManual] = useState(0);
  const [current, setCurrent] = useState(0);
  const travel = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: travel, offset: ['start start', 'end start'] });
  const still = useMotionValue(0);
  useMotionValueEvent(scrollYProgress, 'change', (progress) => {
    if (moving) setCurrent((previous) => activeChapter(progress, previous));
  });
  const active = moving ? current : manual;
  const app = featuredApps[active];

  function preview(index: number) {
    const range = travel.current?.getBoundingClientRect();
    if (moving && range?.height) {
      // Skip the other chapters when choosing a product directly.
      window.scrollTo({
        top: window.scrollY + range.top + range.height * chapters[index].anchor,
        behavior: 'instant',
      });
    } else {
      // Show the result of each action when there is no scroll timeline.
      still.set(index === 0 ? 0 : chapters[index].to);
      setManual(index);
    }
  }

  return (
    <div
      className="home-app-tour"
      data-moving={moving}
      data-app={app.id}
      style={moving ? { minHeight: `${100 + tourTravel}svh` } : undefined}
    >
      <div className="home-app-travel" ref={travel} aria-hidden="true" />
      <div className="home-app-pin container">
        <h2 id="home-apps-title" tabIndex={-1} className="sr-only">
          {t('home.appsFeaturesTitle')}
        </h2>
        <fieldset className="home-app-select" aria-labelledby="home-apps-title">
          {featuredApps.map((product, index) => (
            <button
              key={product.id}
              type="button"
              aria-label={product.name}
              aria-pressed={active === index}
              aria-describedby={`summary-${product.id}`}
              aria-controls="home-app-summary"
              onClick={() => preview(index)}
            >
              <Mark app={product} />
              <bdi>{product.name}</bdi>
              {moving && <Progress timeline={scrollYProgress} index={index} />}
            </button>
          ))}
        </fieldset>
        <div className="home-app-scene" aria-hidden="true" data-sample-content>
          <PhoneFrame
            className="home-app-phone"
            screenClassName="home-app-display"
            statusClassName={app.statusTheme}
          >
            <Suspense fallback={<Mark app={app} />}>
              <AppScreens active={active} timeline={moving ? scrollYProgress : still} />
            </Suspense>
          </PhoneFrame>
        </div>
        <ul className="home-app-summary" id="home-app-summary">
          {featuredApps.map((product, index) => (
            <li key={product.id} inert={index !== active}>
              <h3 id={`summary-${product.id}`}>{t(`home.appCaptions.${product.id}`)}</h3>
              <p>
                <Link
                  to={product.href}
                  className="home-story-link"
                  aria-label={`${t('common.learnMore')} · ${product.name}`}
                >
                  <span>{t('common.learnMore')}</span>
                  <bdi>{product.name}</bdi>
                  <RiArrowRightLine fill="currentColor" width={20} height={20} aria-hidden />
                </Link>
              </p>
              {product.id === 'mention' && <MentionSite />}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function HomeApps({
  moving,
  withPreview,
}: {
  moving: boolean;
  withPreview: boolean;
}) {
  const { t } = useTranslation();
  const interactive = useMediaQuery('screen');
  const showTour = withPreview && interactive;
  return (
    <section id="home-apps" className="home-apps" aria-labelledby="home-apps-title">
      {showTour ? (
        <AppTour moving={moving} />
      ) : (
        <div className="container">
          <h2 id="home-apps-title" tabIndex={-1} className="home-heading">
            {t('home.appsFeaturesTitle')}
          </h2>
        </div>
      )}
      <div className="container home-app-directory">
        <ul className="home-shelf" data-full={!showTour}>
          {(showTour ? moreApps : allApps).map((app) => (
            <li key={app.id}>
              <Link to={app.href}>
                <Mark app={app} />
                <h3>
                  <bdi>{app.name}</bdi>
                </h3>
                <p className="sr-only">{t(`home.appCaptions.${app.id}`)}</p>
              </Link>
              {app.id === 'mention' && <MentionSite />}
            </li>
          ))}
        </ul>
        <Link to="/apps/" className="home-story-link">
          {t('home.exploreAllApps')}
          <RiArrowRightLine width={20} height={20} fill="currentColor" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
