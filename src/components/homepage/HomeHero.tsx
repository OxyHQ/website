import { useId, useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform, type MotionStyle } from 'framer-motion';
import { RiArrowDownLine } from '@oxy.so/bloom/icons/RiArrowDownLine';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useHero, usePage, type HeroMediaRef } from '../../api/hooks';
import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';
import {
  HOME_HERO_POSTER,
  HOME_HERO_POSTER_SRCSET,
  HOME_HERO_POSTER_SIZES,
} from '../../lib/homeFirstPaint';
import './HomeHero.css';

function heroMediaUrl(ref: HeroMediaRef | undefined): string {
  if (!ref) return '';
  if (typeof ref === 'string') return ref;
  return ref.thumbnails?.lg || ref.url || '';
}

// Six lobes meet at the same points as the petals of the Oxy mark.
// A single die keeps the full set of contour lines small in the initial HTML.
const petals =
  'M0 -155 C69 -232 151 -184 134 -77.5 C236 -53 236 53 134 77.5 C151 184 69 232 0 155 C-69 232 -151 184 -134 77.5 C-236 53 -236 -53 -134 -77.5 C-151 -184 -69 -232 0 -155 Z';
const layers = Array.from({ length: 54 }, (_, i) => {
  const t = i / 53;
  const scale = 1 - 0.78 * t;
  return {
    turn: (t * 88 - 13).toFixed(2),
    depth: scale.toFixed(4),
    width: (1.65 / scale).toFixed(2),
  };
});

function Flower() {
  const id = useId();
  const art = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: art, offset: ['center center', 'end start'] });
  const rotation = useTransform(scrollYProgress, [0, 1], [0, 50]);
  return (
    <motion.div
      ref={art}
      className="home-flower"
      aria-hidden="true"
      style={reduce ? undefined : { rotate: rotation }}
    >
      <svg viewBox="-220 -220 440 440" fill="none" focusable="false">
        <defs>
          <path d={petals} id={id} />
          <linearGradient id={id + '-ink'} x1="0.12" x2=".88" y1=".1" y2=".85">
            <stop stopColor="var(--chart-3)" />
            <stop offset=".36" stopColor="var(--chart-2)" />
            <stop offset=".66" stopColor="var(--primary)" />
            <stop offset="1" stopColor="var(--chart-6)" />
          </linearGradient>
        </defs>
        <g stroke={'url(#' + id + '-ink)'}>
          {layers.map(({ turn, depth, width }) => (
            <use
              key={turn}
              href={'#' + id}
              transform={'rotate(' + turn + ') scale(' + depth + ')'}
              strokeWidth={width}
            />
          ))}
        </g>
      </svg>
    </motion.div>
  );
}

function Mission({ poster }: { poster: string }) {
  const { t, locale } = useTranslation();
  const { data } = usePage('home');
  const content =
    locale === 'en' ? data?.sections?.find((section) => section.type === 'all-in-one') : undefined;
  const heading =
    content?.heading || [t('home.allInOneHeadingLine1'), t('home.allInOneHeadingLine2')].join('|');
  const section = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: section, offset: ['start end', 'end start'] });
  // The image is taller than its frame, so it can move without uncovering an edge.
  const y = useTransform(scrollYProgress, [0, 1], ['-7%', '7%']);
  const lift = useTransform(scrollYProgress, [0, 0.48], ['2.5rem', '0rem']);
  const curve = useTransform(scrollYProgress, [0, 0.46], ['11svh', '0svh']);
  const original = poster === HOME_HERO_POSTER;
  return (
    <motion.section
      ref={section}
      id="build-for-everyone"
      aria-labelledby="mission-title"
      tabIndex={-1}
      className="home-mission force-dark"
      style={reduce ? undefined : ({ '--mission-arc': curve } as MotionStyle)}
    >
      <motion.img
        className="home-mission-photo"
        style={reduce ? undefined : { y }}
        alt=""
        src={poster}
        srcSet={original ? HOME_HERO_POSTER_SRCSET : undefined}
        sizes={original ? HOME_HERO_POSTER_SIZES : undefined}
        width={1920}
        height={1080}
        fetchPriority="high"
      />
      <div className="container">
        <motion.div className="home-mission-copy" style={reduce ? undefined : { y: lift }}>
          <h2 className="oxy-title" id="mission-title">
            {heading.split('|').map((line, index) => (
              <span className="block" key={index}>
                {index > 0 && ' '}
                {line}
              </span>
            ))}
          </h2>
          <p className="oxy-copy">{content?.content || t('home.allInOneBody')}</p>
          <Link to="/company/team/" className="home-story-link">
            {t('home.buildLinkTeam')}
            <RiArrowRightLine width={20} height={20} fill="currentColor" aria-hidden />
          </Link>
        </motion.div>
      </div>
    </motion.section>
  );
}

export default function HomeHero() {
  const { t, locale } = useTranslation();
  const { data: hero } = useHero();
  const title = (locale === 'en' && hero?.title) || t('home.heroTitleDefault');
  const poster = heroMediaUrl(hero?.backgroundPoster) || HOME_HERO_POSTER;
  return (
    <>
      <section className="container home-opening" aria-labelledby="home-title">
        <div className="home-opening-copy">
          <h1
            id="home-title"
            className="font-display text-home-title font-medium tracking-[-0.04em] text-balance"
          >
            {title}
          </h1>
          <p className="text-body-md text-muted-foreground text-pretty">
            {t('home.heroCompanyParagraph')}
          </p>
          <div className="oxy-actions">
            <Link className="home-explore" to="/apps/">
              {t('home.exploreAllApps')}
              <RiArrowRightLine width={19} height={19} fill="currentColor" aria-hidden />
            </Link>
            <a className="home-story-link" href="#build-for-everyone">
              {t('home.heroScrollCta')}
              <RiArrowDownLine width={18} height={18} fill="currentColor" aria-hidden />
            </a>
          </div>
        </div>
        <Flower />
      </section>
      <Mission poster={poster} />
    </>
  );
}
