import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { RiDownloadLine } from '@oxy.so/bloom/icons/RiDownloadLine';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { useFairCoinCopy } from '../copy';
import LandingPhone from '../cash/LandingPhone';
import FairCoinSculpture from '../coin/FairCoinSculpture';
import { WalletMark } from './WalletMark';

export const DOWNLOAD = 'https://github.com/FairCoinOfficial/FAIRWallet/releases/latest';

export function WalletHero() {
  const hero = useRef<HTMLElement>(null);
  const { walletPage: copy } = useFairCoinCopy();
  const animated = useMediaQuery('(min-height: 42rem) and (prefers-reduced-motion: no-preference)');
  const compact = useMediaQuery('(max-width: 63.99rem), (max-aspect-ratio: 4/5)');
  const { scrollYProgress } = useScroll({
    target: hero,
    offset: ['start start', 'end end'],
  });
  // The phone and its WebGL coin must follow the same progress as the type.
  // Avoid mixing the browser's document timeline with chapter-local frames.
  const t = useTransform(() => scrollYProgress.get());
  const titleY = useTransform(t, [0, 0.56], ['0svh', '-33svh']);
  const titleFade = useTransform(t, [0.06, 0.42], [1, 0]);
  const hitTest = useTransform(t, (v) => (v > 0.37 ? ('none' as const) : ('auto' as const)));
  const phoneY = useTransform(t, [0, 0.82], ['52svh', '0svh']);
  const phoneAngle = useTransform(t, [0, 0.84], [-7, 0]);
  const coinX = useTransform(
    t,
    [0, 0.32, 0.56, 0.7, 0.8],
    compact ? ['145%', '123%', '31%', '0%', '0%'] : ['-86%', '-76%', '-34%', '-8%', '0%'],
  );
  const coinY = useTransform(
    t,
    [0, 0.32, 0.48, 0.66, 0.8],
    compact ? ['0%', '-84%', '-106%', '-52%', '0%'] : ['12%', '-36%', '-52%', '-28%', '0%'],
  );
  const scale = useTransform(t, [0, 0.3, 0.8], [1, 1.08, 0.185]);
  const turn = useTransform(t, [0, 0.8], [0.36, 0.96]);
  const fade = useTransform(t, [0.8, 0.855], [1, 0]);
  const caption = useTransform(t, [0.74, 0.94], [0, 1]);
  const captionY = useTransform(t, [0.74, 0.94], [32, 0]);
  return (
    <section
      ref={hero}
      data-wallet-hero
      data-faircoin-dark
      className="wallet-hero faircoin-editorial-dark bg-surface"
      aria-labelledby="wallet-title"
    >
      <div className="wallet-stage">
        <motion.div
          className="wallet-intro faircoin-type-group"
          style={animated ? { opacity: titleFade, y: titleY, pointerEvents: hitTest } : undefined}
        >
          <WalletMark />
          <h1 id="wallet-title" className="text-hero">
            FAIRWallet
          </h1>
          <p className="text-intro">{copy.tagline}</p>
          <a className="wallet-download-link" href={DOWNLOAD}>
            <RiDownloadLine aria-hidden width={19} height={19} fill="currentColor" />
            {copy.download}
          </a>
        </motion.div>
        <motion.div
          className="wallet-device"
          style={animated ? { y: phoneY, rotate: phoneAngle } : undefined}
          aria-hidden="true"
        >
          <LandingPhone paused />
          <motion.div
            className="wallet-deposit"
            data-wallet-coin
            style={animated ? { x: coinX, y: coinY, scale, opacity: fade } : undefined}
          >
            <FairCoinSculpture
              className="relative size-full"
              progress={animated ? turn : undefined}
            />
          </motion.div>
        </motion.div>
        <motion.div
          className="wallet-caption container"
          style={animated ? { opacity: caption, y: captionY } : undefined}
        >
          <h2 className="text-section">{copy.quickTitle}</h2>
          <p className="text-intro">{copy.keys}</p>
        </motion.div>
      </div>
    </section>
  );
}
