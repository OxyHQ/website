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
  // Keep the spacing stable when the live feed replaces the seven local samples.
  // At the inside edge, 2 * (r - cardHeight / 2) * tan(π / 24) ≈ 0.23r.
  const count = 24;
  return (
    <motion.div
      inert
      aria-hidden="true"
      style={{ rotate }}
      className="pointer-events-none absolute left-1/2 top-1/2 size-0"
    >
      {Array.from({ length: count }, (_, i) => {
        const listing = deck[i % deck.length];
        return (
          <div
            key={i}
            className="absolute left-0 top-0 w-[calc(var(--wheel-r)*0.205)] [container-type:inline-size]"
            style={{
              transform: `translate(-50%, -50%) rotate(${(360 / count) * i}deg) translateY(calc(-1 * var(--wheel-r)))`,
            }}
          >
            <div className="rounded-[11cqi] bg-card p-[5cqi] text-foreground shadow-lg">
              <img
                src={listing.imageUrl}
                alt=""
                draggable={false}
                className="aspect-[5/4] w-full rounded-[7cqi] object-cover"
              />
              <p className="mt-[5cqi] truncate px-[2cqi] text-[7cqi] leading-tight">
                {listing.title}
              </p>
              <p className="truncate px-[2cqi] pb-[2cqi] text-[9cqi] font-semibold leading-tight">
                {listing.monthlyAmount.toLocaleString('en-GB')} {listing.currency}
              </p>
            </div>
          </div>
        );
      })}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared building blocks                                              */
/* ------------------------------------------------------------------ */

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
      className={`flex w-full max-w-[780px] flex-col items-center justify-center gap-8 rounded-[40px] bg-card px-3 py-8 shadow-[0_50px_140px_-50px_color-mix(in_srgb,var(--foreground)_40%,transparent)] md:min-h-[400px] md:flex-row md:justify-center md:gap-8 md:rounded-[12rem] md:px-12 md:py-8 ${className}`}
    >
      {children}
    </div>
  );
}

/** Tinted rounded inset that frames a card inside an ellipse scene. */
function GrayInset({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`grid shrink-0 place-items-center rounded-[28px] bg-[color-mix(in_oklab,var(--foreground)_5%,var(--card))] p-3 md:min-w-[314px] md:p-5 ${className}`}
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
      className="w-[min(22vw,104px)] rounded-2xl bg-card p-1.5 shadow-[0_10px_30px_-14px_color-mix(in_srgb,var(--foreground)_40%,transparent)] ring-1 ring-foreground/5"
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
    <h1 className="mx-auto max-w-[calc(var(--wheel-r)*1.48)] text-balance text-center font-display text-[clamp(1.375rem,calc(var(--wheel-r)*0.11),3.6rem)] font-semibold uppercase leading-[1.05] tracking-tight text-secondary-foreground">
      <span className="homiio-landing-accent-theme block text-[clamp(2.5rem,calc(var(--wheel-r)*0.22),6.5rem)] leading-[0.95] text-primary-text">
        Homiio.
      </span>{' '}
      Rental made easy
    </h1>
  );
}

function TransparentScene({ deck }: { deck: readonly HomiioListing[] }) {
  return (
    <StadiumPanel>
      <div className="text-center max-w-[230px] md:text-left">
        <SceneHeading>Transparent listings</SceneHeading>
        <SceneText>
          See property histories, report issues, and know your landlord&rsquo;s record before you
          rent.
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
      <div className="text-center max-w-[230px] md:text-left">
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
      <div className="text-center max-w-[230px] md:text-left">
        <SceneHeading>Trusted Score system</SceneHeading>
        <SceneText>
          Check a profile’s Ethos score and listing history before you get in touch.
        </SceneText>
      </div>
      <GrayInset className="!p-2 sm:!p-4">
        <div className="flex gap-1.5 sm:gap-2">
          <TrustCard listing={deck[1 % deck.length]} ok={false} />
          <TrustCard listing={deck[2 % deck.length]} ok />
          <TrustCard listing={deck[3 % deck.length]} ok />
        </div>
      </GrayInset>
    </StadiumPanel>
  );
}

/** Leave a glimpse of the spinning listings between each pair of scenes. */
function Panels({ deck }: { deck: readonly HomiioListing[] }) {
  return (
    <div className="flex w-full flex-col items-center gap-[clamp(2rem,8svh,6rem)]">
      <TransparentScene deck={deck} />
      <RoommateScene />
      <TrustScene deck={deck} />
    </div>
  );
}

export default function HomiioWheelHero() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const deck = useHomiioDeck();

  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const rotate = useTransform(scrollYProgress, [0, 1], [0, 120]);
  // Track the first scene separately so changing the length of the page
  // never makes the heading collide with the listings.
  const intro = useRef<HTMLDivElement>(null);
  const { scrollYProgress: introProgress } = useScroll({
    target: intro,
    offset: ['start start', 'end start'],
  });
  const titleOpacity = useTransform(introProgress, [0, 0.12], [1, 0]);
  // The wheel is sized from width on tall phones. Counter the viewport
  // travel during the fade, keeping the title inside the inner circle.
  const titleDrift = useTransform(introProgress, [0, 0.12], ['0svh', '11svh']);
  const sindi = useRef<HTMLDivElement>(null);
  const { scrollYProgress: sindiEntry } = useScroll({
    target: sindi,
    offset: ['start end', 'start 60%'],
  });
  const wheelOpacity = useTransform(sindiEntry, [0, 1], [1, 0]);

  return (
    <div ref={ref} className="relative [--wheel-r:min(46vw,clamp(20rem,48svh,36rem))]">
      {!reduce && (
        <motion.div
          className="pointer-events-none sticky top-0 h-svh"
          style={{
            opacity: wheelOpacity,
            maskImage:
              'linear-gradient(transparent var(--site-header-occlusion-bottom), var(--foreground) calc(var(--site-header-occlusion-bottom) + 2.5rem))',
          }}
        >
          <Wheel rotate={rotate} deck={deck} />
        </motion.div>
      )}
      <div
        className={`relative z-10 flex flex-col items-center px-4 pb-[12svh] ${reduce ? '' : '-mt-[100svh]'}`}
      >
        <div
          className={`flex items-center justify-center ${reduce ? 'pb-14 pt-40' : 'min-h-svh'}`}
          ref={intro}
        >
          <motion.div style={reduce ? undefined : { opacity: titleOpacity, y: titleDrift }}>
            <HeroScene />
          </motion.div>
        </div>
        <Panels deck={deck} />
        <div ref={sindi} className="w-full max-w-6xl pt-[16svh]">
          <HomiioFeatureCards />
        </div>
      </div>
    </div>
  );
}
