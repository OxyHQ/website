import { useRef, type ReactNode } from 'react';
import { motion, useScroll, useTransform, useReducedMotion, type MotionValue } from 'framer-motion';
import { RiCheckFill } from '@oxy.so/bloom/icons/RiCheckFill';
import { RiForbidLine } from '@oxy.so/bloom/icons/RiForbidLine';
import HomiioPropertyCard from './HomiioPropertyCard';
import HomiioMatchCard from './HomiioMatchCard';
import HomiioFeatureCards from './HomiioFeatureCards';
import { CoinGlyph } from './icons';
import { useHomiioDeck, type HomiioListing } from './data';

/* ------------------------------------------------------------------ */
/* Rotating wheel                                                      */
/* ------------------------------------------------------------------ */

function Wheel({ rotate, deck }: { rotate: MotionValue<number>; deck: readonly HomiioListing[] }) {
  // Three laps of the deck pack a dense, near-touching ring.
  const cards = [...deck, ...deck, ...deck];
  const n = cards.length;
  return (
    <motion.div
      style={{ rotate }}
      className="pointer-events-none absolute left-1/2 top-1/2 z-0 h-0 w-0 [--wheel-r:clamp(190px,55vw,260px)] sm:[--wheel-r:clamp(280px,36svh,440px)]"
    >
      {cards.map((listing, i) => {
        const angle = (360 / n) * i;
        return (
          <div
            key={`${listing.id}-${i}`}
            className="absolute left-0 top-0"
            style={{
              transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(calc(-1 * var(--wheel-r)))`,
            }}
          >
            <HomiioPropertyCard listing={listing} className="scale-[0.55] opacity-95 sm:scale-90" />
          </div>
        );
      })}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared building blocks                                              */
/* ------------------------------------------------------------------ */

/** Wide rounded panel — used for the Meet Sindi feature row. */
function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`w-full max-w-4xl rounded-[44px] bg-card px-8 py-10 shadow-[0_50px_140px_-50px_color-mix(in_srgb,var(--foreground)_40%,transparent)] sm:rounded-[72px] sm:px-16 sm:py-14 ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * The signature Homiio scene shell: a wide card-coloured stadium (a fully-rounded
 * rectangle — straight top/bottom, semicircular ends) holding a heading on one
 * side and a tinted inset (with the relevant card) on the other, exactly like
 * the original landing's 960×490 / 600px-radius panel. Stacks to a rounded card
 * on narrow screens.
 */
function StadiumPanel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`flex w-full max-w-[780px] flex-col items-center justify-center gap-8 rounded-[40px] bg-card px-8 py-10 shadow-[0_50px_140px_-50px_color-mix(in_srgb,var(--foreground)_40%,transparent)] sm:h-[380px] sm:flex-row sm:justify-center sm:gap-12 sm:rounded-full sm:px-12 sm:py-6 ${className}`}
    >
      {children}
    </div>
  );
}

/** Tinted rounded inset that frames a card inside an ellipse scene. */
function GrayInset({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`grid shrink-0 place-items-center rounded-[28px] bg-[color-mix(in_oklab,var(--foreground)_5%,var(--card))] p-6 sm:min-w-[330px] sm:p-7 ${className}`}
    >
      {children}
    </div>
  );
}

function SceneHeading({ children }: { children: ReactNode }) {
  return (
    <h2 className="font-display text-[clamp(1.35rem,2.6vw,2rem)] font-semibold uppercase leading-tight tracking-tight text-foreground">
      {children}
    </h2>
  );
}

function SceneText({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 max-w-[15rem] text-base leading-snug text-muted-foreground">{children}</p>
  );
}

function TrustCard({ listing, ok }: { listing: HomiioListing; ok: boolean }) {
  return (
    <div
      data-sample-content
      className="w-[80px] sm:w-[104px] rounded-2xl bg-card p-1.5 shadow-[0_10px_30px_-14px_color-mix(in_srgb,var(--foreground)_40%,transparent)] ring-1 ring-foreground/5"
    >
      <div className="relative overflow-hidden rounded-xl">
        <img
          src={listing.imageUrl}
          alt={listing.title}
          className="h-[64px] sm:h-[78px] w-full object-cover"
          draggable={false}
        />
        {/* The marks sit on a photo, so they take the accent (dark) inks. */}
        <div className="homiio-landing-accent-theme absolute inset-0 grid place-items-center">
          {ok ? (
            <span
              aria-hidden="true"
              className="inline-flex text-success-text drop-shadow-[0_2px_6px_color-mix(in_srgb,var(--background)_40%,transparent)]"
            >
              <RiCheckFill width={36} height={36} fill="currentColor" />
            </span>
          ) : (
            <span
              aria-hidden="true"
              className="inline-flex text-error drop-shadow-[0_2px_6px_color-mix(in_srgb,var(--background)_40%,transparent)]"
            >
              <RiForbidLine width={36} height={36} fill="currentColor" />
            </span>
          )}
        </div>
      </div>
      <p className="mt-1 line-clamp-2 px-0.5 text-[9px] font-semibold leading-tight text-foreground">
        {listing.title}
      </p>
      <div className="flex items-center gap-0.5 px-0.5 pb-0.5">
        <CoinGlyph className="h-3 w-3 text-foreground" />
        <span className="text-xs font-extrabold text-foreground">
          {listing.monthlyAmount.toLocaleString('en-GB')}
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Scenes                                                              */
/* ------------------------------------------------------------------ */

function HeroScene() {
  return (
    <h1 className="mx-auto max-w-2xl text-center font-display text-[clamp(2.25rem,5.5vw,4rem)] font-semibold uppercase leading-[1.05] tracking-tight text-secondary-foreground">
      <span className="homiio-landing-accent-theme block text-[clamp(3.5rem,9vw,6.5rem)] leading-[0.95] text-primary-text">
        Homiio.
      </span>
      Rental made easy
    </h1>
  );
}

function TransparentScene({ deck }: { deck: readonly HomiioListing[] }) {
  return (
    <StadiumPanel>
      <div className="text-center sm:max-w-[230px] sm:text-left">
        <SceneHeading>Transparent listings</SceneHeading>
        <SceneText>
          See property histories, report issues, and know your landlord&rsquo;s record before you
          rent&mdash;fairness first.
        </SceneText>
      </div>
      <GrayInset>
        <HomiioPropertyCard listing={deck[0]} />
      </GrayInset>
    </StadiumPanel>
  );
}

function RoommateScene() {
  return (
    <StadiumPanel>
      <GrayInset>
        <HomiioMatchCard />
      </GrayInset>
      <div className="text-center sm:max-w-[230px] sm:text-left">
        <SceneHeading>Roommate harmony</SceneHeading>
        <SceneText>
          Match with like-minded people through values-based profiles and shared-living
          compatibility.
        </SceneText>
      </div>
    </StadiumPanel>
  );
}

function TrustScene({ deck }: { deck: readonly HomiioListing[] }) {
  return (
    <StadiumPanel>
      <div className="text-center sm:max-w-[230px] sm:text-left">
        <SceneHeading>Trusted Score system</SceneHeading>
        <SceneText>
          Powered by Oxy reputation, Homiio highlights trustworthy users and properties, and reveals
          unethical behavior.
        </SceneText>
      </div>
      <GrayInset className="!p-3 sm:!p-5">
        <div className="flex gap-1.5 sm:gap-2">
          <TrustCard listing={deck[1 % deck.length]} ok={false} />
          <TrustCard listing={deck[2 % deck.length]} ok />
          <TrustCard listing={deck[3 % deck.length]} ok />
        </div>
      </GrayInset>
    </StadiumPanel>
  );
}

function SindiScene() {
  return (
    <div className="mt-[14vh] flex w-full max-w-5xl flex-col items-center">
      <h2 className="mb-6 text-center font-display text-[clamp(1.75rem,4vw,3rem)] font-semibold uppercase leading-tight tracking-tight text-foreground">
        Meet Sindi
      </h2>
      <Panel className="sm:py-14">
        <HomiioFeatureCards />
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Hero (pinned wheel + tightly-stacked panels) + reduced fallback     */
/* ------------------------------------------------------------------ */

/** Sky to ground: the cobalt `--secondary` fading into the cream `--content-area`. */
const GRADIENT =
  'bg-[linear-gradient(180deg,var(--secondary)_0%,color-mix(in_oklab,var(--secondary)_80%,var(--card))_20%,color-mix(in_oklab,var(--secondary)_28%,var(--card))_36%,var(--content-area)_50%,var(--content-area)_100%)]';

/** The feature panels, stacked with ~1rem between them (like the original). */
function Panels({ deck }: { deck: readonly HomiioListing[] }) {
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <TransparentScene deck={deck} />
      <RoommateScene />
      <TrustScene deck={deck} />
      <SindiScene />
    </div>
  );
}

export default function HomiioWheelHero() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const deck = useHomiioDeck();

  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const rotate = useTransform(scrollYProgress, [0, 1], [0, 105]);

  if (reduce) {
    return (
      <div className={`relative overflow-hidden ${GRADIENT}`}>
        <div className="flex flex-col items-center gap-4 px-6 pb-[14vh] pt-[16vh]">
          <HeroScene />
          <Panels deck={deck} />
        </div>
      </div>
    );
  }

  return (
    // z-20 keeps the whole hero (and its overflowing wheel) above the next
    // section, so the wheel rides over the spiral instead of being clipped.
    <div ref={ref} className={`relative z-20 ${GRADIENT}`}>
      {/* The rotating wheel pins behind the hero content. No overflow clip, so
          it's never hard-cut at the hand-off — it just scrolls over the spiral. */}
      <div className="pointer-events-none sticky top-0 z-0 h-[90svh]">
        <Wheel rotate={rotate} deck={deck} />
      </div>
      {/* Content scrolls over the wheel: hero title, then the stacked panels. */}
      <div className="relative z-10 -mt-[90svh] flex flex-col items-center px-6 pb-[16vh]">
        <div className="flex min-h-[90svh] items-center justify-center">
          <HeroScene />
        </div>
        <Panels deck={deck} />
      </div>
    </div>
  );
}
