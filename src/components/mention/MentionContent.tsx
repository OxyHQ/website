import { useRef } from 'react';
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import MentionPostCard from './MentionPostCard';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useTranslation } from '../../lib/i18n';
import { MENTION_POSTS } from './data';
import { MENTION_URL } from './copy';
import MentionFAQ from './MentionFAQ';
import MentionPhone from './MentionPhone';
import MentionFeatures from './MentionFeatures';
import './Mention.css';

function OpenMention({ children }: { children: string }) {
  return (
    <a className="mention-action" href={MENTION_URL}>
      {children}
      <RiArrowRightUpLine width={19} height={19} fill="currentColor" aria-hidden />
    </a>
  );
}

function FloatingPost({ index, progress }: { index: number; progress: MotionValue<number> }) {
  const post = MENTION_POSTS[index];
  const end = 0.295 + index * 0.019;
  const spread = useTransform(progress, [0, 0.12, end], [1, 0.88, 0]);
  const opacity = useTransform(progress, [end - 0.09, end - 0.02], [1, 0]);
  const transform = useTransform(
    spread,
    (s) =>
      `translate(calc(-50% + var(--dx) * ${s}),calc(-50% + var(--dy) * ${s})) rotate(calc(var(--angle) * ${s})) scale(${0.42 + 0.58 * s})`,
  );
  return (
    <motion.div className="mention-float" style={{ transform, opacity }}>
      <MentionPostCard post={post} />
    </motion.div>
  );
}

function FeedExperience() {
  const { t } = useTranslation();
  const scene = useRef<HTMLElement>(null);
  const animate = useMediaQuery('(prefers-reduced-motion: no-preference) and (min-height: 540px)');
  const { scrollYProgress: progress } = useScroll({
    target: scene,
    offset: ['start start', 'end end'],
  });
  const copyY = useTransform(progress, [0, 0.22], ['0svh', '-40svh']);
  const copyOpacity = useTransform(progress, [0.035, 0.16], [1, 0]);
  const visibility = useTransform(progress, (v) => (v > 0.17 ? 'hidden' : 'visible'));
  const clouds = useTransform(progress, [0, 1], ['0%', '-18%']);
  const titleOpacity = useTransform(progress, [0.31, 0.45], [0, 1]);
  const drift = useTransform(progress, [0.3, 0.62, 1], ['8svh', '0svh', '-4svh']);

  return (
    <section
      ref={scene}
      data-mention-scene
      className="mention-scene"
      data-motion={animate}
      aria-labelledby="mention-name"
    >
      <div className="mention-stage">
        <motion.div
          className="mention-sky"
          style={animate ? { y: clouds } : undefined}
          aria-hidden
        />
        <motion.div
          className="mention-intro"
          style={{
            y: animate ? copyY : 0,
            opacity: animate ? copyOpacity : 1,
            visibility: animate ? visibility : 'visible',
          }}
        >
          <h1 id="mention-name">
            <a href={MENTION_URL}>Mention</a>
          </h1>
          <p>{`${t('mentionPage.sentence')}.`}</p>
          <OpenMention>{`${t('common.open')} Mention`}</OpenMention>
        </motion.div>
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
        <MentionPhone progress={progress} animate={animate} />
      </div>
    </section>
  );
}

export default function MentionContent() {
  const { t } = useTranslation();
  return (
    <div className="mention-landing">
      <FeedExperience />
      <MentionFeatures />
      <MentionFAQ />
      <section className="mention-finale">
        <span aria-hidden className="mention-symbol" />
        <h2 className="oxy-title">{t('mentionPage.typographyClosing')}</h2>
        <OpenMention>{t('mentionPage.join')}</OpenMention>
      </section>
    </div>
  );
}
