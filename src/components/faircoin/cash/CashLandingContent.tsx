import { BrandScope } from '../../../theme/BrandScope';
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { motion, useInView } from 'framer-motion';
import { Button } from '@oxy.so/bloom/button';
import { useFairCoinCopy, useFairCoinHref } from '../copy';
import { Link } from '../../../lib/navigation';
import LandingPhone from './LandingPhone';
import { FairCoinMark } from './FairWalletGlyph';
import ExplorerStats from './ExplorerStats';
import { useLandingMotion } from './useLandingMotion';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import ParticipationChapter from '../participation/ParticipationChapter';

const TITLE =
  'text-balance font-display text-[clamp(2.25rem,3.5vw,3.5rem)] font-medium leading-[1.05] tracking-[-.035em]';
const HERO_TITLE =
  'text-balance font-display text-[clamp(3.25rem,6vw,5.5rem)] font-medium leading-[1.02] tracking-[-.045em]';
const COPY = 'text-pretty text-[length:var(--landing-type)] leading-[1.55] tracking-[-.01em]';

/** The reference's 12-column composition: 3 columns copy, 4 media, 3 copy.
 * Each desktop chapter occupies one viewport. Mobile places the media first.
 */
function Stage({
  id,
  title,
  children,
  visual,
  dark = false,
  free = false,
  exit = 'fade',
  paused,
  toggle,
}: {
  id: string;
  title: string;
  children: ReactNode;
  visual: ReactNode | ((paused: boolean) => ReactNode);
  dark?: boolean;
  free?: boolean;
  exit?: 'wipe' | 'fade';
  paused: boolean;
  toggle: () => void;
}) {
  const { motion: motionCopy } = useFairCoinCopy();
  const section = useRef<HTMLElement>(null);
  // A fixed phone stays geometrically in view even when its mask is hidden.
  // Playback must follow its chapter, not the phone's viewport coordinates.
  const inView = useInView(section, { amount: 0.75 });
  const content = typeof visual === 'function' ? visual(paused || !inView) : visual;
  return (
    <BrandScope className={dark ? 'faircoin-editorial-dark' : 'faircoin-editorial'}>
      <section
        ref={section}
        id={id}
        data-phone-stage
        data-phone-exit={exit}
        data-section-tone={dark ? 'dark' : 'light'}
        className={`${dark ? 'faircoin-editorial-dark bg-primary-foreground' : 'faircoin-editorial bg-card'} layout-px-bleed relative py-[60px] text-foreground lg:h-svh lg:min-h-[600px] lg:py-[10svh]`}
      >
        <div className="grid items-center gap-x-5 lg:h-full lg:grid-cols-12 lg:gap-x-6">
          <div className="relative order-first mb-[clamp(24px,7vh,54px)] flex h-[min(50svh,140vw)] items-center justify-center lg:order-none lg:col-span-4 lg:col-start-5 lg:row-start-1 lg:mb-0 lg:h-full">
            {free ? (
              content
            ) : (
              <div
                data-phone-anchor
                className="relative aspect-[.462] h-full max-w-full lg:max-h-[min(56vw,58rem)]"
              >
                <div data-scroll-phone className="relative size-full">
                  <div data-phone-mask className="size-full overflow-hidden rounded-[44px]">
                    {content}
                  </div>
                  <Button asChild appearance="outline" tone="neutral" iconOnly size="sm">
                    <button
                      type="button"
                      onClick={toggle}
                      aria-label={paused ? motionCopy.play : motionCopy.pause}
                      aria-pressed={paused}
                      className="absolute -right-3 bottom-0 sm:-right-10 motion-reduce:hidden!"
                    >
                      {paused ? '▶' : 'Ⅱ'}
                    </button>
                  </Button>
                </div>
              </div>
            )}
          </div>
          <h2
            data-stage-copy
            className={`${TITLE} mb-5 lg:mb-0 lg:col-span-3 lg:col-start-1 lg:row-start-1`}
          >
            {title}
          </h2>
          <div
            data-stage-copy
            className={`${COPY} lg:col-span-3 lg:col-start-10 lg:row-start-1 [&_p]:mb-8`}
          >
            {children}
          </div>
        </div>
      </section>
    </BrandScope>
  );
}

function CardFan() {
  const cards = [
    { angle: -82.5, color: 'bg-ring' },
    { angle: -75, color: 'bg-secondary' },
    { angle: -60, color: 'bg-card' },
    { angle: -45, color: 'bg-chart-5' },
    { angle: -30, color: 'bg-ring' },
    { angle: -15, color: 'bg-primary-foreground' },
  ];
  return (
    <div
      data-card-fan
      aria-hidden="true"
      className="faircoin-editorial-green relative aspect-[1.67] w-[min(85%,39svh)] lg:w-full lg:max-w-[min(480px,56svh)]"
    >
      {cards.map(({ color, angle }, i) => (
        <div
          key={angle}
          data-fan-card={angle}
          className={`absolute left-1/2 top-1/2 aspect-[1.58] w-full -translate-1/2 overflow-hidden rounded-[5%] border border-foreground/10 p-[5%] text-primary-foreground shadow-xl ${color}`}
          style={{ transform: `rotate(${angle}deg)` }}
        >
          {i === cards.length - 1 ? (
            <>
              <img
                src="/faircoin/objects/city-helmet.webp"
                alt=""
                className="absolute -left-[8%] -top-[25%] w-[80%]"
                width={960}
                height={960}
                loading="lazy"
              />
              <span className="absolute right-[8%] top-[10%] text-[clamp(12px,1.4vw,22px)] text-primary">
                FairCoin
              </span>
              <img
                src="/images/apps/faircoin.svg"
                alt=""
                className="absolute bottom-[12%] left-[8%] size-[13%]"
              />
            </>
          ) : (
            <span className="float-right text-[clamp(12px,1.4vw,22px)]">FairCoin</span>
          )}
        </div>
      ))}
    </div>
  );
}

function ObjectFilm({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { amount: 0.5 });
  return (
    <div
      ref={ref}
      className="faircoin-editorial-dark relative flex size-full items-center justify-center overflow-hidden bg-primary-foreground"
      aria-hidden="true"
    >
      <motion.img
        src="/faircoin/objects/home-key.webp"
        width={960}
        height={960}
        alt=""
        loading="lazy"
        className="absolute top-[8%] w-[125%] max-w-none"
        animate={
          paused || !visible
            ? { rotate: 0, scale: 1, y: 0 }
            : { rotate: [-12, 12, -12], scale: [1, 0.9, 1], y: ['0%', '12%', '0%'] }
        }
        transition={{ duration: paused ? 0 : 12, repeat: paused ? 0 : Infinity, ease: 'easeInOut' }}
      />
      <motion.img
        src="/faircoin/objects/market-tote.webp"
        width={960}
        height={960}
        alt=""
        loading="lazy"
        className="absolute bottom-[6%] right-[-8%] w-[78%]"
        animate={paused || !visible ? { rotate: 0, y: 0 } : { rotate: [5, -5, 5], y: [0, -25, 0] }}
        transition={{ duration: paused ? 0 : 9, repeat: paused ? 0 : Infinity, ease: 'easeInOut' }}
      />
    </div>
  );
}

function EverydayGrid() {
  const { landing, formatLocale } = useFairCoinCopy();
  const href = useFairCoinHref();
  const copy = landing.everyday;
  const sampleAmount = (12.5).toLocaleString(formatLocale, { minimumFractionDigits: 2 });
  const items = [
    {
      label: copy.send,
      href: href('/wallet/'),
      type: 'amount',
    },
    { label: copy.keys, href: href('/wallet/'), type: 'keys' },
    { label: copy.purchases, href: href('/buy/'), type: 'tote' },
    { label: copy.receive, href: href('/wallet/'), type: 'notification' },
  ];
  return (
    <BrandScope className="faircoin-editorial-dark">
      <section
        id="everyday"
        data-section-tone="dark"
        data-parallax-grid
        className="faircoin-editorial-dark layout-px-bleed relative overflow-hidden bg-primary-foreground py-[60px] text-foreground lg:min-h-[max(700px,100svh)] lg:py-[7svh] lg:grid lg:content-center"
      >
        <div className="lg:flex lg:h-full lg:flex-col lg:justify-center lg:pt-10">
          <div className="mb-12 flex flex-col items-start justify-between gap-7 lg:mb-[clamp(24px,5vh,60px)] lg:flex-row lg:items-end">
            <div>
              <h2 className={TITLE}>{copy.title}</h2>
              <p className={`${COPY} mt-[1.75em] text-balance min-[760px]:mt-[1.111em]`}>
                {copy.body}
              </p>
            </div>
            <Button asChild appearance="solid" size="lg">
              <Link to={href('/wallet/')}>{copy.cta}</Link>
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-5">
            {items.map((item) => (
              <div
                key={item.type}
                data-parallax-card
                className="group relative [container-type:inline-size]"
              >
                <Link
                  to={item.href}
                  className="block outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <div
                    aria-hidden="true"
                    className={`relative flex aspect-[.863402] lg:max-h-[48svh] items-center justify-center overflow-hidden rounded-[15.9%/13%] [container-type:inline-size] ${item.type === 'keys' ? 'faircoin-editorial bg-card text-foreground' : 'faircoin-editorial-green bg-ring text-primary-foreground'}`}
                  >
                    {item.type === 'amount' && (
                      <div
                        data-transfer-amount
                        className="faircoin-editorial flex w-[84%] items-center justify-center gap-[3cqw] rounded-full bg-card py-[4cqw] text-[19cqw] leading-none tracking-tight text-foreground tabular-nums"
                      >
                        <FairCoinMark className="size-[14cqw]!" />
                        {sampleAmount}
                      </div>
                    )}
                    {item.type === 'keys' && (
                      <div className="grid h-[76%] w-[84%] grid-cols-3 grid-rows-2 gap-x-[5cqw] gap-y-[9cqw]">
                        {['a', 'b', 'c', 'd', 'e', 'f'].map((key) => (
                          <span
                            key={key}
                            className="bg-primary [mask-image:url('/images/apps/faircoin.svg')] [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]"
                          />
                        ))}
                      </div>
                    )}
                    {item.type === 'tote' && (
                      <img
                        src="/faircoin/objects/market-scene.webp"
                        alt=""
                        width={960}
                        height={1112}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    )}
                    {item.type === 'notification' && (
                      <>
                        <div
                          className="faircoin-editorial absolute -inset-[15%] rotate-[-20deg] scale-125 bg-card blur-[8cqw]"
                          aria-hidden="true"
                        >
                          <div className="faircoin-editorial-green absolute -left-[5%] -top-[10%] h-[70%] w-[40%] rotate-[-25deg] rounded-full bg-ring" />
                          <div className="faircoin-editorial-green absolute -right-[10%] top-[10%] h-[90%] w-[45%] rotate-[-25deg] rounded-full bg-ring" />
                        </div>
                        <div
                          data-transfer-receipt
                          className="faircoin-editorial relative mx-[7%] flex w-full items-center gap-[3cqw] rounded-[5cqw] bg-card px-[4%] py-[7%] text-foreground shadow-sm"
                        >
                          <span className="faircoin-editorial-green flex size-[15cqw] shrink-0 items-center justify-center rounded-full bg-ring text-[6cqw] text-primary-foreground">
                            ↓
                          </span>
                          <span className="text-[4.8cqw] leading-tight">
                            {copy.received}
                            <span className="mt-1 block text-[.75em] text-muted-foreground">
                              {sampleAmount} FAIR · {copy.example}
                            </span>
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                  <p className={`${COPY} mt-2 lg:w-4/5 lg:text-balance`}>{item.label}</p>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>
    </BrandScope>
  );
}

export default function CashLandingContent({
  phoneRef,
  ready,
  onToneChange,
}: {
  phoneRef: RefObject<HTMLDivElement | null>;
  ready: boolean;
  onToneChange: (dark: boolean) => void;
}) {
  const { landing, motion: motionCopy } = useFairCoinCopy();
  const href = useFairCoinHref();
  const root = useRef<HTMLDivElement>(null);
  const reduce = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [paused, setPaused] = useState(false);
  const motionPaused = paused || reduce;
  const showingIntro = useRef(!ready);
  useLayoutEffect(() => {
    if (ready && showingIntro.current) {
      showingIntro.current = false;
      root.current?.querySelector('h1')?.focus({ preventScroll: true });
    }
  }, [ready]);
  const toggle = () => setPaused((p) => !p);
  useLandingMotion(root, motionPaused, ready, onToneChange);
  const controls = { paused: motionPaused, toggle };
  const heroClass = `faircoin-editorial-green layout-px-bleed relative overflow-hidden pb-[70px] pt-[calc(var(--site-header-height)+var(--hero-banner)+2rem)] text-primary-foreground lg:h-svh lg:min-h-[600px] lg:pb-0 lg:pt-[calc(var(--site-header-height)+var(--hero-banner))] [--hero-banner:0px] [body:has(.site-banner)_&]:[--hero-banner:var(--site-header-banner-visible-height)] ${motionPaused ? '' : 'lg:[@media(min-height:700px)]:overflow-visible'}`;
  return (
    <div
      ref={root}
      className="faircoin-editorial relative isolate bg-card font-sans text-foreground [&_h2]:font-display [--landing-type:clamp(1rem,1.32vw,1.25rem)]"
    >
      <div data-landing-canvas className="pointer-events-none fixed inset-0 -z-10 bg-card" />
      <BrandScope className={heroClass}>
        <section data-faircoin-hero data-section-tone="light" className={heroClass}>
          <div data-hero-background className="pointer-events-none absolute inset-0 bg-ring" />
          <div
            data-hero-content
            className="relative grid items-center gap-x-5 min-[760px]:text-center lg:h-full lg:grid-cols-12 lg:text-left"
          >
            <h1
              data-hero-copy
              tabIndex={-1}
              className={`${HERO_TITLE} mb-8 w-full outline-none min-[760px]:mx-auto min-[760px]:max-w-[500px] lg:col-span-4 lg:row-start-1 lg:mx-0 lg:mb-0 lg:max-w-none`}
            >
              {landing.heroTitle[0]}
              <br />
              {landing.heroTitle[1]}
            </h1>
            <div className="relative order-3 mx-auto mt-8 w-full max-w-[284px] lg:absolute lg:left-1/2 lg:top-[9.5svh] lg:mt-0 lg:w-[30.35vw] lg:max-w-[437px] lg:-translate-x-1/2">
              <div data-hero-device className="text-left">
                <LandingPhone phoneRef={phoneRef} paused={!ready || motionPaused} />
              </div>
            </div>
            <div
              data-hero-copy
              className={`${COPY} w-full min-[760px]:mx-auto min-[760px]:max-w-[500px] lg:col-span-3 lg:col-start-10 lg:row-start-1 lg:mx-0 lg:max-w-none`}
            >
              <p>{landing.heroBody}</p>
              <div className="mt-8">
                <Button asChild appearance="solid" size="lg">
                  <Link to={href('/wallet/')}>{landing.getStarted}</Link>
                </Button>
              </div>
            </div>
          </div>
          <Button asChild appearance="outline" tone="neutral" iconOnly size="sm">
            <button
              type="button"
              onClick={toggle}
              aria-label={paused ? motionCopy.play : motionCopy.pause}
              aria-pressed={paused}
              className="absolute bottom-5 left-5 motion-reduce:hidden!"
            >
              {paused ? '▶' : 'Ⅱ'}
            </button>
          </Button>
        </section>
      </BrandScope>
      <Stage
        id="wallet"
        exit="wipe"
        title={landing.wallet.title}
        visual={(paused) => <LandingPhone paused={paused} />}
        {...controls}
      >
        <p>{landing.wallet.body}</p>
        <Button asChild appearance="solid" size="lg">
          <Link to={href('/wallet/')}>{landing.wallet.cta}</Link>
        </Button>
      </Stage>
      <Stage
        id="possibilities"
        title={landing.values.title}
        visual={<CardFan />}
        dark
        free
        {...controls}
      >
        <p>{landing.values.body}</p>
        <Button asChild appearance="solid" size="lg">
          <Link to={href('/buy/')}>{landing.values.cta}</Link>
        </Button>
      </Stage>
      <EverydayGrid />
      <Stage
        id="values"
        title={landing.meaning.title}
        visual={(paused) => <ObjectFilm paused={paused} />}
        {...controls}
      >
        <p>{landing.meaning.body}</p>
        <Button asChild appearance="solid" size="lg">
          <Link to={href('/wallet/')}>{landing.meaning.cta}</Link>
        </Button>
      </Stage>
      <Stage
        id="pockets"
        title={landing.pockets.title}
        visual={(paused) => <LandingPhone screen="pockets" paused={paused} />}
        {...controls}
      >
        <p>{landing.pockets.body}</p>
        <Button asChild appearance="solid" size="lg">
          <Link to={href('/wallet/')}>{landing.pockets.cta}</Link>
        </Button>
      </Stage>
      <Stage
        id="send"
        title={landing.send.title}
        visual={(paused) => <LandingPhone screen="send" paused={paused} />}
        {...controls}
      >
        <p>{landing.send.body}</p>
        <Button asChild appearance="solid" size="lg">
          <Link to={href('/wallet/')}>{landing.send.cta}</Link>
        </Button>
      </Stage>
      <Stage
        id="security"
        dark
        title={landing.security.title}
        visual={(paused) => <LandingPhone screen="security" paused={paused} />}
        {...controls}
      >
        <p>{landing.security.body}</p>
        <Button asChild appearance="solid" size="lg">
          <Link to={href('/wallet/')}>{landing.security.cta}</Link>
        </Button>
      </Stage>
      <Stage
        id="community"
        exit="wipe"
        title={landing.community.title}
        visual={
          <img
            src="/faircoin/objects/community.webp"
            alt={landing.community.imageAlt}
            width={1000}
            height={1778}
            loading="lazy"
            className="size-full object-cover"
          />
        }
        {...controls}
      >
        <p>{landing.community.body}</p>
        <Button asChild appearance="solid" size="lg">
          <a href="https://github.com/FairCoinOfficial">{landing.community.cta}</a>
        </Button>
      </Stage>
      <BrandScope className="faircoin-editorial-dark">
        <section
          id="get-started"
          data-section-tone="dark"
          className="faircoin-editorial-dark layout-px-bleed relative bg-primary-foreground py-[60px] text-foreground lg:flex lg:min-h-[max(650px,100svh)] lg:flex-col lg:justify-center lg:py-[10svh]"
        >
          <h2 className={`${HERO_TITLE} mb-12 max-w-4xl lg:mb-[10svh]`}>{landing.numbersTitle}</h2>
          <ExplorerStats />
        </section>
      </BrandScope>
      <ParticipationChapter />
    </div>
  );
}
