import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { RiPauseFill } from '@oxy.so/bloom/icons/RiPauseFill';
import { RiPlayFill } from '@oxy.so/bloom/icons/RiPlayFill';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { Link } from '../../../lib/navigation';
import { BrandScope } from '../../../theme/BrandScope';
import { exchangeWideQuery } from '../coin/exchange';
import FairCoinSculpture from '../coin/FairCoinSculpture';
import { useFairCoinCopy, useFairCoinHref } from '../copy';
import { OpenSource, ParticipationChapter } from '../participation/ParticipationChapter';
import { useFairCoinHeader } from '../useFairCoinHeader';
import LandingPhone, { type PhoneScreen } from './LandingPhone';
import ExplorerStats from './ExplorerStats';
import WalletChapter from './WalletChapter';

import './currency.css';

type IntroProps = { phoneRef: RefObject<HTMLDivElement | null>; ready: boolean };

function walletScreen(hash: string): PhoneScreen {
  const id = hash.slice(1);
  return id === 'pockets' || id === 'send' || id === 'security' ? id : 'wallet';
}

function Opening({
  phoneRef,
  ready,
  paused,
  toggle,
}: IntroProps & { paused: boolean; toggle: () => void }) {
  const { landing, motion: controls } = useFairCoinCopy();
  const href = useFairCoinHref();
  const hero = useRef<HTMLDivElement>(null);
  const wasIntro = useRef(!ready);
  // Restore a linked disclosure before the router scrolls to its button.
  // After navigation the reader can still switch screens or close the panel.
  const { hash } = useLocation();
  const [lastHash, setLastHash] = useState(hash);
  const [screen, setScreen] = useState(() => walletScreen(hash));
  if (lastHash !== hash) {
    setLastHash(hash);
    setScreen(walletScreen(hash));
  }
  const landscape = useMediaQuery('(min-width: 64rem)');
  const canAnimate = useMediaQuery(
    '(min-height: 42rem) and (prefers-reduced-motion: no-preference)',
  );
  const animate = canAnimate && !paused;
  const { scrollYProgress } = useScroll({ target: hero, offset: ['start start', 'end start'] });
  const t = useTransform(() => scrollYProgress.get());
  const y = useTransform(t, [0, 0.93], landscape ? ['0svh', '-4svh'] : ['0svh', '-46svh']);
  const scale = useTransform(t, [0, 1], [1, landscape ? 0.77 : 0.5]);
  const titleFade = useTransform(t, [0.14, 0.55], [1, 0]);
  // Start with the curved bottom just below the fold, then let the full-width
  // arc lift with the page as the phone settles into Wallet.
  const arcScale = useTransform(t, [0, 1], [1.27, 1]);
  useLayoutEffect(() => {
    if (ready && wasIntro.current) {
      wasIntro.current = false;
      hero.current?.querySelector('h1')?.focus({ preventScroll: true });
    }
  }, [ready]);

  return (
    <div
      className="currency-opening [&_.currency-controls_button]:scroll-mt-[max(35svh,var(--site-header-occlusion-bottom))]"
      data-static={(paused && canAnimate) || undefined}
    >
      <div data-faircoin-hero className="currency-hero" ref={hero}>
        <motion.div
          aria-hidden="true"
          className="faircoin-editorial-green currency-aura"
          style={{ scaleY: animate ? arcScale : 1 }}
        />
        <motion.div
          data-hero-copy
          className="currency-title layout-px-bleed"
          style={{ opacity: animate ? titleFade : 1 }}
        >
          <h1 tabIndex={-1} className="text-page outline-none">
            {landing.heroTitle[0]} <br />
            {landing.heroTitle[1]}
          </h1>
          <div>
            <p className="text-intro">{landing.heroBody}</p>
            <Link to={href('/wallet/')} className="currency-action">
              {landing.getStarted}
              <RiArrowRightLine aria-hidden width={20} height={20} fill="currentColor" />
            </Link>
          </div>
        </motion.div>
        <button
          type="button"
          onClick={toggle}
          aria-label={paused ? controls.play : controls.pause}
          aria-pressed={paused}
          className="currency-pause motion-reduce:hidden!"
        >
          {paused ? (
            <RiPlayFill aria-hidden width={18} height={18} fill="currentColor" />
          ) : (
            <RiPauseFill aria-hidden width={18} height={18} fill="currentColor" />
          )}
        </button>
      </div>
      <div className="currency-device-rail">
        <div className="currency-window">
          <motion.div
            data-hero-device
            className="currency-device"
            style={animate ? { y, scale } : { y: 0, scale: 1 }}
          >
            <LandingPhone phoneRef={phoneRef} paused={!ready || paused} screen={screen} />
          </motion.div>
        </div>
      </div>
      <WalletChapter screen={screen} onSelect={setScreen} paused={paused} />
    </div>
  );
}

function Circulation({ paused }: { paused: boolean }) {
  const { landing } = useFairCoinCopy();
  const href = useFairCoinHref();
  const section = useRef<HTMLDivElement>(null);
  const wide = useMediaQuery(exchangeWideQuery);
  const tall = useMediaQuery('(min-height: 36rem)');
  const moving = tall && !paused;
  const pinned = wide && moving;
  const passage = useRef<HTMLDivElement>(null);
  const { scrollYProgress: passageScroll } = useScroll({
    target: passage,
    offset: ['start end', 'end end'],
  });
  const { scrollYProgress: reading } = useScroll({
    target: passage,
    offset: ['end end', 'end start'],
  });
  const readable = { opacity: 1, pointerEvents: 'auto' } as const;
  const { scrollYProgress } = useScroll({
    target: section,
    offset: [wide ? 'start end' : 'start 50%', 'end end'],
  });
  // Separate the three tracks so translated copy can grow without
  // changing the point where the camera picks up the final payment.
  // Sample in JS alongside the WebGL draw, including when this subtree
  // remounts inside the brand scope or an anchor restores a scroll offset.
  const payment = useTransform(() => scrollYProgress.get());
  // Subscribe to the three source values directly. Combining a derived payment
  // with the two raw tracks can leave the scene one chapter behind on a jump.
  const progress = useTransform(
    () => (scrollYProgress.get() + passageScroll.get() + reading.get()) / 3,
  );
  const arc = useTransform(payment, [0, wide ? 0.4 : 0.32], ['50% 26svh', '50% 0svh']);
  const receive = useTransform(payment, [0.57, 0.725], [1, 0]);
  const pay = useTransform(payment, [0.54, 0.71], [0, 1]);
  const receivePointer = useTransform(receive, (value) => (value > 0.2 ? 'auto' : 'none'));
  const payPointer = useTransform(pay, (value) => (value > 0.2 ? 'auto' : 'none'));
  return (
    <BrandScope className="faircoin-editorial-dark">
      <motion.div
        style={
          moving
            ? { borderTopLeftRadius: arc, borderTopRightRadius: arc }
            : { borderTopLeftRadius: 0, borderTopRightRadius: 0 }
        }
        id="possibilities"
        data-faircoin-dark
        data-static={!moving || undefined}
        data-pinned={pinned || undefined}
        className="faircoin-editorial-dark circulation bg-background text-foreground"
      >
        <div className="circulation-rail">
          <FairCoinSculpture
            className="circulation-stage"
            pose="circulation"
            progress={progress}
            paused={!moving}
          />
        </div>
        <div ref={section} className="circulation-inner layout-px-bleed">
          <section id="values">
            <motion.div
              className="circulation-copy"
              style={pinned ? { opacity: receive, pointerEvents: receivePointer } : readable}
            >
              <h2 className="text-page">{landing.values.title}</h2>
              <p className="text-intro">{landing.values.body}</p>
              <Link className="currency-more" to={href('/buy/')}>
                {landing.values.cta}
                <RiArrowRightLine aria-hidden width={19} height={19} fill="currentColor" />
              </Link>
            </motion.div>
          </section>
          <section id="everyday">
            <motion.div
              className="circulation-copy"
              style={pinned ? { opacity: pay, pointerEvents: payPointer } : readable}
            >
              <h2 className="text-page">{landing.meaning.title}</h2>
              <p className="text-intro">{landing.meaning.body}</p>
              <Link className="currency-more" to={href('/wallet/')}>
                {landing.wallet.cta}
                <RiArrowRightLine aria-hidden width={19} height={19} fill="currentColor" />
              </Link>
            </motion.div>
          </section>
        </div>
        <div ref={passage} aria-hidden="true" className="circulation-passage" />
        <ParticipationChapter moving={moving} />
      </motion.div>
    </BrandScope>
  );
}

export default function CashLandingContent({
  phoneRef,
  ready,
  onToneChange,
}: IntroProps & { onToneChange: (dark: boolean) => void }) {
  const page = useFairCoinHeader(onToneChange);
  const { landing } = useFairCoinCopy();
  const reduce = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [paused, setPaused] = useState(false);
  const stop = paused || reduce;
  return (
    <div ref={page} className="faircoin-editorial bg-card text-foreground">
      <Opening
        phoneRef={phoneRef}
        ready={ready}
        paused={stop}
        toggle={() => setPaused((p) => !p)}
      />
      <Circulation paused={stop} />
      <OpenSource paused={stop} />
      <BrandScope className="faircoin-editorial-dark">
        <section
          id="get-started"
          data-faircoin-dark
          className="faircoin-editorial-dark currency-figures layout-px-bleed bg-primary-foreground text-foreground"
        >
          <div>
            <h2 className="text-page">{landing.numbersTitle}</h2>
            <FairCoinSculpture pose="signature" paused={stop} className="currency-signature" />
          </div>
          <ExplorerStats />
        </section>
      </BrandScope>
    </div>
  );
}
