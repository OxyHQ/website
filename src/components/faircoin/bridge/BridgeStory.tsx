import { useRef } from 'react';
import { motion, useMotionValue, useScroll, useTransform } from 'framer-motion';
import { RiArrowDownLine } from '@oxy.so/bloom/icons/RiArrowDownLine';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { Link } from '../../../lib/navigation';
import { useFairCoinCopy, useFairCoinHref } from '../copy';
import BridgeLandscape from './BridgeLandscape';

export default function BridgeStory() {
  const href = useFairCoinHref();
  const { bridge } = useFairCoinCopy();
  const story = useRef<HTMLDivElement>(null);
  const animated = useMediaQuery('(min-height: 38rem) and (prefers-reduced-motion: no-preference)');
  const still = useMotionValue(0);
  const { scrollYProgress } = useScroll({
    target: story,
    offset: ['start start', 'end end'],
  });
  const progress = animated ? scrollYProgress : still;
  // Let the next chapter rise through the transparent scene without showing
  // two whole chapters at once. Static and short layouts use natural flow.
  const chapterProgress = useTransform(() => scrollYProgress.get());
  const intro = useTransform(chapterProgress, [0.25, 0.36], [1, 0]);
  const deposit = useTransform(chapterProgress, [0.36, 0.47, 0.75, 0.86], [0, 1, 1, 0]);
  const arrival = useTransform(chapterProgress, [0.86, 0.97], [0, 1]);
  return (
    <div className="faircoin-editorial-green [--bridge-lime:var(--ring)]">
      <div ref={story} className="bridge-story faircoin-editorial bg-card text-foreground">
        <motion.header
          className="bridge-chapter bridge-intro"
          style={{ opacity: animated ? intro : 1 }}
        >
          <div className="faircoin-type-group">
            <h1 className="bridge-heading text-hero">{bridge.heroTitle}</h1>
            <p>{bridge.heroBody}</p>
            <div className="bridge-links">
              <Link className="bridge-button" to={href('/buy/')}>
                {bridge.tradeCta}{' '}
                <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
              </Link>
              <a href="#how-it-works" className="bridge-link">
                {bridge.howCta}{' '}
                <RiArrowDownLine width={18} height={18} fill="currentColor" aria-hidden />
              </a>
            </div>
          </div>
        </motion.header>
        <BridgeLandscape className="bridge-landscape" progress={progress} />
        <motion.section
          id="how-it-works"
          className="bridge-chapter"
          style={{ opacity: animated ? deposit : 1 }}
        >
          <div className="faircoin-type-group">
            <h2 className="bridge-heading text-page">{bridge.depositTitle}</h2>
            <p>{bridge.depositBody}</p>
            <a href="#arrival" className="bridge-button">
              {bridge.wayBackCta}{' '}
              <RiArrowDownLine width={18} height={18} fill="currentColor" aria-hidden />
            </a>
          </div>
        </motion.section>
        <motion.section
          id="arrival"
          className="bridge-chapter"
          style={{ opacity: animated ? arrival : 1 }}
        >
          <div className="faircoin-type-group">
            <h2 className="bridge-heading text-page">{bridge.backTitle}</h2>
            <p>{bridge.backBody}</p>
            <Link className="bridge-button" to={href('/unwrap/')}>
              {bridge.unwrapCta}{' '}
              <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
            </Link>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
