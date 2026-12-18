import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { COMMONS_PLAY_URL } from '../commons/commonsData';
import Button from '../ui/Button';
import { AnimatedTitle } from '../ui/AnimatedTitle';
import { APP_CARD_IMAGES } from '../../data/appCardImages';
import { useTranslation } from '../../lib/i18n';

// The two edges are painted by the neighbouring sections. Only the curves
// move, so the links, the hand and the background never share a clipping mask.
function NightEdges({ progress }: { progress: MotionValue<number> }) {
  const entrance = useTransform(progress, [0, 0.46], [1, 0]);
  const exit = useTransform(progress, [0.42, 0.94], [0, 1]);
  return (
    <>
      <motion.svg
        aria-hidden="true"
        className="home-night-entry"
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
        style={{ scaleY: entrance }}
      >
        <path d="M0 0H100V10Q50 -9 0 10Z" />
      </motion.svg>
      <motion.svg
        aria-hidden="true"
        className="home-night-exit"
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
        style={{ scaleY: exit }}
      >
        <path d="M0 10Q50 -9 100 10Z" />
      </motion.svg>
    </>
  );
}

export default function CommonsAppSection({ feature = false }: { feature?: boolean }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  // The backdrop is 140% tall and starts 20% above the band, so a ±8% drift of
  // its own height still leaves it covering the band edge to edge.
  const backdropY = useTransform(scrollYProgress, [0, 1], ['-8%', '8%']);
  // The phone only ever moves DOWN from its resting position. Lifting it would
  // raise the photo's hard bottom edge into the band and show the cut.
  const phoneY = useTransform(scrollYProgress, [0, 1], ['22%', '0%']);
  const lift = useTransform(scrollYProgress, [0.08, 0.6, 1], ['48%', '5%', '0%']);
  const turn = useTransform(scrollYProgress, [0.08, 0.65], [-9, 0]);
  const hand = feature ? { y: lift, rotate: turn, originY: 1 } : { y: phoneY };

  return (
    <section
      ref={ref}
      id={feature ? 'home-commons' : undefined}
      className="home-commons force-dark relative isolate overflow-hidden"
    >
      <motion.img
        src={'/images/landing/commons-night.webp'}
        alt=""
        aria-hidden="true"
        style={reduce ? undefined : { y: backdropY }}
        className="-z-20 absolute -top-[20%] left-0 h-[140%] w-full object-cover"
        width={1794}
        height={877}
        loading="lazy"
        decoding="async"
      />
      {/* The illustration is busiest on the left, where the copy sits. The
          band is a night scene in either theme, so it takes the `.force-dark`
          palette and the scrim is that palette's background. */}
      <div
        className={
          feature
            ? 'home-night-shade'
            : '-z-10 absolute inset-0 bg-linear-to-r from-background/88 via-background/72 via-45% to-background/35 max-lg:bg-linear-to-b max-lg:from-background/85 max-lg:via-background/60 max-lg:via-60% max-lg:to-background/85'
        }
      />

      {/* No bottom padding on the right: the phone is meant to rise out of the
          band's lower edge rather than float in the middle of it. */}
      <div className="container pt-(--home-space)">
        <div
          className={
            feature
              ? 'home-night-layout'
              : 'grid items-end gap-6 lg:grid-cols-2 lg:gap-x-(--layout-column-gap)'
          }
        >
          <div
            className={
              feature
                ? 'home-night-copy'
                : 'text-foreground max-lg:text-center lg:pb-(--home-space)'
            }
          >
            {feature && (
              <div className="home-night-brand">
                <img
                  src="/images/commons/commons-mark.svg"
                  width="32"
                  height="32"
                  loading="lazy"
                  alt=""
                />
                {t('home.commonsTitle')}
              </div>
            )}
            <AnimatedTitle static={feature} as="h2" className="mb-5 home-heading">
              {feature ? t('home.tickerOneAccount') : t('home.commonsTitle')}
            </AnimatedTitle>
            <p className="max-w-[500px] text-intro opacity-80 max-lg:mx-auto">
              {t('home.commonsDescription')}
            </p>

            <div className="mt-(--oxy-action-gap) flex flex-col gap-5 max-lg:items-center">
              {!feature && (
                <p className="max-w-[530px] text-sm leading-body opacity-80">
                  {t('home.commonsDetails')}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3 max-lg:justify-center">
                <a
                  href={COMMONS_PLAY_URL}
                  className="inline-flex min-h-11 items-center rounded-full transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground"
                >
                  <img
                    className="block"
                    src="/images/badges/google-play.svg"
                    alt={t('home.googlePlay')}
                    width={128}
                    height={38}
                  />
                </a>
                <Button
                  href="/commons/"
                  aria-label={`${t('common.learnMore')} · Commons`}
                  variant="inverse"
                  className="min-h-11"
                >
                  {t('common.learnMore')}
                </Button>
              </div>
            </div>
          </div>

          <motion.div
            style={reduce ? undefined : hand}
            className={feature ? 'home-night-hand' : 'self-end max-lg:mt-4'}
          >
            <img
              src={APP_CARD_IMAGES['/commons']}
              alt={t('home.commonsImageAlt')}
              className="mx-auto h-auto w-full max-w-[320px] object-contain drop-shadow-[0_30px_60px_color-mix(in_srgb,var(--background)_45%,transparent)] sm:max-w-[440px] lg:max-w-none"
              width={577}
              height={433}
              loading="lazy"
              decoding="async"
            />
          </motion.div>
        </div>
      </div>
      {feature && !reduce && <NightEdges progress={scrollYProgress} />}
    </section>
  );
}
