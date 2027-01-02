import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useSceneAnchor } from '../../hooks/useSceneAnchor';
import { chapters, smoothStep, TOUR_LENGTH, TRAVEL } from './tour';
import { motion, useMotionValue, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { RiArrowDownLine } from '@oxy.so/bloom/icons/RiArrowDownLine';
import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { recipeStyle } from '../brand/recipe-style';
import { MentionSignature } from '../social/MentionIcon';
import MentionPostCard from './MentionPostCard';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useTranslation } from '../../lib/i18n';
import { useLocalizedHref } from '../../lib/useLocalizedHref';
import { markBrand } from '../../lib/trademark';
import { MENTION_POSTS } from './data';
import { MENTION_URL } from './copy';
import MentionFAQ from './MentionFAQ';
import MentionPhone from './MentionPhone';
import MentionFeatures from './MentionFeatures';
import { useMentionEntrance } from './useMentionEntrance';
import { useTourPlayback } from './useTourPlayback';
import './Mention.css';

function ExploreMention({ onStart, children }: { onStart: () => void; children: string }) {
  return (
    <button type="button" className="mention-action" onClick={onStart}>
      <span>
        {children}
        <svg className="mention-swash" viewBox="0 0 136 10" preserveAspectRatio="none" aria-hidden>
          <path
            d="M2 8 Q52 -1 133 4 Q89 3 62 7"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            pathLength="1"
          />
        </svg>
      </span>
      <RiArrowDownLine width={22} height={22} fill="currentColor" aria-hidden />
    </button>
  );
}

function FloatingPost({ index, progress }: { index: number; progress: MotionValue<number> }) {
  const post = MENTION_POSTS[index];
  const end = 0.285 + index * 0.015;
  const spread = useTransform(progress, (p) => 1 - smoothStep(0.025, end, p));
  const opacity = useTransform(progress, [end - 0.09, end - 0.02], [1, 0]);
  const transform = useTransform(
    spread,
    (s) =>
      `translate(calc(-50% + var(--dx) * ${s}),calc(-50% + var(--dy) * ${s})) rotate(calc(var(--angle) * ${s})) scale(${0.63 + 0.37 * s})`,
  );
  return (
    <motion.div className="mention-float" style={{ transform, opacity }}>
      <MentionPostCard post={post} />
    </motion.div>
  );
}

const closingTheme = recipeStyle('mono', 'dark');

function FeedExperience() {
  const { t } = useTranslation();
  const localizedHref = useLocalizedHref();
  const scene = useSceneAnchor<HTMLElement>();
  const animate = useMediaQuery('(prefers-reduced-motion: no-preference) and (min-height: 540px)');
  // Anchor the end in scene coordinates so the changing browser toolbar
  // on mobile cannot move an action relative to its deep link.
  const travel = TOUR_LENGTH * TRAVEL;
  const { scrollYProgress } = useScroll({
    target: scene,
    offset: ['start start', [travel / (100 + travel), 0]],
  });
  const position = useTourPlayback(scrollYProgress, animate);
  const { hash } = useLocation();
  const linked = chapters.find(({ name }) => name === hash.slice(1))?.anchor ?? 0;
  const manual = useMotionValue<number>(linked);
  useEffect(() => manual.set(linked), [manual, linked]);
  const progress = animate ? position : manual;
  const {
    stage,
    heading,
    toolbarMark,
    device,
    flight,
    ink,
    docked,
    visibility: iconVisibility,
  } = useMentionEntrance(progress, animate);
  const copyY = useTransform(progress, [0, 0.12], ['0svh', '3svh']);
  const copyOpacity = useTransform(progress, [0.02, 0.115], [1, 0]);
  const visibility = useTransform(progress, (v) => (v >= 0.115 ? 'hidden' : 'visible'));
  // Keep one sky tied to the actual scroll, independent of the phone's timed actions.
  const clouds = useTransform(scrollYProgress, [0, 1], ['0%', '-18%']);
  const titleOpacity = useTransform(progress, [0.31, 0.4, 0.82, 0.95], [0, 1, 1, 0]);
  const drift = useTransform(progress, [0.3, 0.62, 1], ['8svh', '0svh', '-4svh']);

  function startTour() {
    const root = scene.current;
    if (!root || !stage.current) return;
    if (!animate) {
      const controls = root.querySelector('.mention-static-tour');
      manual.set(chapters[0].anchor);
      controls?.querySelector('button')?.focus({ preventScroll: true });
      controls?.scrollIntoView({ block: 'start', behavior: 'instant' });
      return;
    }
    // One stage height lands just before the feed starts scrolling. Native
    // smooth scrolling lets a wheel or touch gesture take over mid-entrance.
    const top = root.getBoundingClientRect().top + stage.current.clientHeight;
    root.querySelector<HTMLElement>('[data-mention-phone]')?.focus({ preventScroll: true });
    window.scrollBy({ top, behavior: 'smooth' });
  }

  return (
    <section
      ref={scene}
      data-mention-scene
      className="mention-scene"
      data-motion={animate}
      style={animate ? { height: `${100 + travel}svh` } : undefined}
      aria-labelledby="mention-name"
    >
      <div className="mention-stage" ref={stage}>
        <motion.div
          className="mention-sky"
          style={animate ? { y: clouds } : undefined}
          aria-hidden
        />
        <div className="mention-intro">
          <h1 id="mention-name" ref={heading} aria-label="Mention">
            <motion.span
              className="mention-hero-icon"
              style={{
                transform: animate ? flight : 'none',
                opacity: animate ? ink : 1,
                visibility: animate ? iconVisibility : 'visible',
              }}
            >
              <MentionSignature />
              <a
                href={localizedHref(MENTION_URL)}
                title={`${t('common.open')} Mention`}
                aria-label={`${t('common.open')} Mention`}
              >
                Mention™
              </a>
            </motion.span>
          </h1>
          <motion.div
            style={{
              y: animate ? copyY : 0,
              opacity: animate ? copyOpacity : 1,
              visibility: animate ? visibility : 'visible',
            }}
          >
            <p>{markBrand('Oxy', `${t('mentionPage.sentence')}.`)[0]}</p>
            <ExploreMention onStart={startTour}>
              {animate ? t('mentionTour.scrollToExplore') : t('mentionTour.tourLabel')}
            </ExploreMention>
          </motion.div>
        </div>
        {animate && (
          <>
            <div className="mention-collage" data-sample-content aria-hidden="true">
              {MENTION_POSTS.slice(0, 4).map((post, index) => (
                <FloatingPost key={post.time} index={index} progress={progress} />
              ))}
            </div>
            <motion.div
              className="mention-statement"
              aria-hidden
              style={{ opacity: titleOpacity, y: drift }}
            >
              <span>{t('mentionPage.screensLine1')}</span>
              <span>{t('mentionPage.screensLine2')}</span>
            </motion.div>
          </>
        )}
        <MentionFeatures progress={progress} animate={animate} />
        {!animate &&
          chapters.map(({ name }) => (
            <span key={name} className="mention-anchor" aria-hidden id={name} />
          ))}
        <MentionPhone
          progress={progress}
          animate={animate}
          toolbarMark={toolbarMark}
          device={device}
          docked={docked}
        />
      </div>
      {animate &&
        chapters.map(({ name, anchor }) => (
          <span
            aria-hidden
            key={name}
            id={name}
            className="mention-anchor"
            style={{ top: `${anchor * TRAVEL}svh` }}
          />
        ))}
    </section>
  );
}

export default function MentionContent() {
  const { t } = useTranslation();
  const localizedHref = useLocalizedHref();
  return (
    <div className="mention-landing">
      <FeedExperience />
      <section className="mention-finale" style={closingTheme}>
        <span aria-hidden className="mention-symbol" />
        <h2 className="oxy-title">{t('mentionPage.typographyClosing')}</h2>
        <a className="mention-action" href={localizedHref(MENTION_URL)}>
          {t('mentionPage.join')}
          <RiArrowRightUpLine width={20} height={20} fill="currentColor" aria-hidden />
        </a>
      </section>
      <MentionFAQ />
    </div>
  );
}
