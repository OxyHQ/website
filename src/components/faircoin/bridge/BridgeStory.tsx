import { useEffect, useRef } from 'react';
import { motion, useMotionValue, useScroll, useTransform } from 'framer-motion';
import { RiArrowDownLine } from '@oxy.so/bloom/icons/RiArrowDownLine';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { Link } from '../../../lib/navigation';
import { useFairCoinHref } from '../copy';
import BridgeRelief from './BridgeRelief';

export default function BridgeStory() {
  const href = useFairCoinHref();
  const story = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const animated = useMediaQuery('(min-height: 38rem) and (prefers-reduced-motion: no-preference)');
  const still = useMotionValue(0);
  const { scrollYProgress } = useScroll({ target: story, offset: ['start start', 'end end'] });
  const progress = animated ? scrollYProgress : still;
  // Let the next chapter rise through the transparent scene without showing
  // two whole chapters at once. Static and short layouts use natural flow.
  const deposit = useTransform(scrollYProgress, [0.18, 0.41], [0, 1]);
  const arrival = useTransform(scrollYProgress, [0.68, 0.91], [0, 1]);
  useEffect(() => {
    let active = true;
    let dispose: (() => void) | undefined;
    // The relief is also the first paint, so the scene never blocks navigation.
    import('./bridgeScene')
      .then(({ mountBridge }) => {
        if (active && canvas.current) dispose = mountBridge(canvas.current, progress);
      })
      .catch(() => {
        /* The inline illustration also works without WebGL. */
      });
    return () => {
      active = false;
      dispose?.();
    };
  }, [progress]);

  return (
    <div className="faircoin-editorial-green [--bridge-lime:var(--ring)]">
      <div ref={story} className="bridge-story faircoin-editorial bg-card text-foreground">
        <header className="bridge-chapter bridge-intro">
          <div>
            <h1 className="bridge-heading text-hero">FairCoin Bridge</h1>
            <p>Move FAIR between FairCoin and Base, one for one.</p>
            <a href="#how-it-works" className="bridge-button">
              See how it works{' '}
              <RiArrowDownLine width={18} height={18} fill="currentColor" aria-hidden />
            </a>
          </div>
        </header>
        <div aria-hidden="true" className="bridge-landscape">
          <canvas ref={canvas} />
          <BridgeRelief progress={progress} />
        </div>
        <motion.section
          id="how-it-works"
          className="bridge-chapter"
          style={{ opacity: animated ? deposit : 1 }}
        >
          <div>
            <h2 className="bridge-heading text-page">From FAIR to WFAIR.</h2>
            <p>
              The bridge holds the FAIR you deposit and issues the same amount of wrapped FairCoin
              on Base.
            </p>
            <a href="#arrival" className="bridge-button">
              See the way back{' '}
              <RiArrowDownLine width={18} height={18} fill="currentColor" aria-hidden />
            </a>
          </div>
        </motion.section>
        <motion.section
          id="arrival"
          className="bridge-chapter"
          style={{ opacity: animated ? arrival : 1 }}
        >
          <div>
            <h2 className="bridge-heading text-page">Back to FairCoin.</h2>
            <p>
              Burn WFAIR on Base. After confirmation, the bridge releases FAIR to your FairCoin
              address.
            </p>
            <Link className="bridge-button" to={href('/unwrap/')}>
              Unwrap WFAIR{' '}
              <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
            </Link>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
