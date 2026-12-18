import { useRef } from 'react';
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { RiArrowDownLine } from '@oxy.so/bloom/icons/RiArrowDownLine';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { RiCheckLine } from '@oxy.so/bloom/icons/RiCheckLine';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { Link } from '../../../lib/navigation';
import { FairCoinMark } from '../cash/FairWalletGlyph';
import { WalletHome, WalletNavigation } from '../cash/FairWalletDemoScreens';
import LandingPhone from '../cash/LandingPhone';
import { useFairCoinHref } from '../copy';

// The example follows the first incoming transfer in FAIRWallet's activity feed.
// It never connects to a wallet or constructs a transaction.
const steps = ['WFAIR burned', 'Confirmed on Base', 'FAIR sent', 'FAIR delivered'];

function TransferSeal({ progress }: { progress: MotionValue<number> }) {
  const rotation = useTransform(progress, [0, 0.7], [0, 155]);
  return (
    <div className="relative mx-auto grid size-[264px] place-items-center">
      <motion.svg
        viewBox="-132 -132 264 264"
        className="absolute inset-0 size-full text-primary"
        style={{ rotate: rotation }}
        fill="none"
        stroke="currentColor"
      >
        {Array.from({ length: 38 }, (_, i) => (
          <ellipse
            key={i * 5}
            rx="124"
            ry={55 + 15 * Math.sin((i * Math.PI) / 19)}
            transform={`rotate(${(i * 180) / 38})`}
            strokeWidth="1.4"
          />
        ))}
      </motion.svg>
      <FairCoinMark size={76} />
    </div>
  );
}

function TransferStep({ index, progress }: { index: number; progress: MotionValue<number> }) {
  const at = 0.3 + 0.1 * index;
  const scale = useTransform(progress, [at, at + 0.045], [0, 1]);
  return (
    <div className="flex h-[54px] items-center gap-4">
      <span className="size-8 rounded-full border border-border">
        <motion.span
          style={{ scale }}
          className="grid size-full place-items-center rounded-full bg-primary text-primary-foreground"
        >
          <RiCheckLine width={20} height={20} fill="currentColor" />
        </motion.span>
      </span>
      <span>{steps[index]}</span>
    </div>
  );
}

function BridgeDemo({ progress }: { progress: MotionValue<number> }) {
  const amountY = useTransform(progress, [0.15, 0.32], ['0%', '-100%']);
  const trackingY = useTransform(progress, [0.15, 0.32], ['100%', '0%']);
  const walletY = useTransform(progress, [0.68, 0.82], ['103%', '0%']);
  const previousScale = useTransform(progress, [0.68, 0.82], [1, 0.89]);
  return (
    <LandingPhone>
      <motion.div
        style={{ scale: previousScale }}
        className="flex h-full flex-col items-center px-5 pt-6"
      >
        <div className="flex items-center gap-2 text-xl font-semibold">
          <FairCoinMark size={24} /> FairCoin Bridge
        </div>
        <div className="my-auto">
          <TransferSeal progress={progress} />
        </div>
        <div className="mb-10 w-full overflow-hidden rounded-[34px] bg-surface">
          <div className="px-6 pt-6 pb-3">
            <div className="text-base text-muted-foreground">Unwrap on Base</div>
            <div className="flex items-baseline gap-2">
              <span className="fairwallet-amount text-[54px] font-semibold leading-tight">
                12.5
              </span>
              <span className="text-xl font-medium">WFAIR</span>
            </div>
          </div>
          <div className="relative h-[244px] overflow-hidden border-t border-border/70">
            <motion.div
              style={{ y: amountY }}
              className="absolute inset-0 flex flex-col justify-between p-6"
            >
              <div className="flex justify-between">
                <span className="text-muted-foreground">From</span>Base
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">To</span>FairCoin
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Ratio</span>1 WFAIR = 1 FAIR
              </div>
              <div className="flex items-center justify-between rounded-2xl bg-primary px-5 py-4 font-semibold text-primary-foreground">
                You receive{' '}
                <span className="flex items-center gap-1.5">
                  <FairCoinMark size={18} className="!text-current" /> 12.5 FAIR
                </span>
              </div>
            </motion.div>
            <motion.div style={{ y: trackingY }} className="absolute inset-0 px-6 py-3">
              {steps.map((label, index) => (
                <TransferStep key={label} index={index} progress={progress} />
              ))}
            </motion.div>
          </div>
        </div>
      </motion.div>
      <motion.div
        style={{ y: walletY }}
        className="absolute inset-0 overflow-hidden rounded-t-[36px] bg-background"
      >
        <div className="absolute inset-x-0 top-0 bottom-16 overflow-hidden">
          <WalletHome />
        </div>
        <WalletNavigation />
      </motion.div>
    </LandingPhone>
  );
}

export default function BridgeStory() {
  const href = useFairCoinHref();
  const story = useRef<HTMLDivElement>(null);
  const pinned = useMediaQuery(
    '(min-width: 60rem) and (min-height: 38rem) and (prefers-reduced-motion: no-preference)',
  );
  const { scrollYProgress } = useScroll({ target: story, offset: ['start start', 'end end'] });
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  // On short or narrow screens the phones move with their chapters. Finish each
  // transition as its chapter enters, before it reaches the reading position.
  const preview = useTransform(scrollYProgress, (value) => (reduced ? 0 : Math.min(value, 0.14)));
  const tracking = useTransform(scrollYProgress, (value) =>
    reduced ? 0.55 : Math.max(0.28, Math.min(0.66, value + 0.08)),
  );
  const delivered = useTransform(scrollYProgress, (value) =>
    reduced ? 1 : Math.max(0.67, value + 0.06),
  );
  const device = (progress: MotionValue<number>) => (
    <div aria-hidden="true" className="bridge-device">
      <BridgeDemo progress={progress} />
    </div>
  );
  return (
    <div ref={story} className="bridge-story">
      <header className="bridge-chapter bridge-intro faircoin-editorial-green bg-ring text-primary-foreground">
        <div className="container">
          <h1 className="bridge-heading text-page">FairCoin Bridge</h1>
          {!pinned && device(preview)}
          <div>
            <p>Take FAIR to Base as wrapped FairCoin (WFAIR), or bring it back to your wallet.</p>
            <a className="bridge-button" href="#how-it-works">
              See how it works{' '}
              <RiArrowDownLine width={18} height={18} fill="currentColor" aria-hidden />
            </a>
          </div>
        </div>
      </header>
      {pinned && <div className="bridge-rail">{device(scrollYProgress)}</div>}
      <section id="how-it-works" className="bridge-chapter bg-card">
        <div className="container">
          <h2 className="bridge-heading text-page">Back to FairCoin.</h2>
          {!pinned && device(tracking)}
          <div>
            <p>
              To unwrap 12.5 WFAIR, enter your FairCoin address and sign a transaction on Base to
              burn those tokens.
            </p>
            <p>Once Base confirms the burn, the bridge releases 12.5 FAIR from custody.</p>
            <a href="#arrival" className="bridge-link">
              Follow the transfer{' '}
              <RiArrowDownLine width={18} height={18} fill="currentColor" aria-hidden />
            </a>
          </div>
        </div>
      </section>
      <section
        id="arrival"
        className="bridge-chapter faircoin-editorial-dark bg-primary-foreground text-foreground"
      >
        <div className="container">
          <h2 className="bridge-heading text-page">12.5 FAIR, received.</h2>
          {!pinned && device(delivered)}
          <div>
            <p>
              Check your wallet’s activity for the incoming FAIR. You can spend it as soon as the
              transfer settles on FairCoin.
            </p>
            <Link className="bridge-button" to={href('/unwrap/')}>
              Unwrap WFAIR{' '}
              <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
