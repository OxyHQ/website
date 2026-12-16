import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { COMMONS_PLAY_URL } from '../commons/commonsData';
import Button from '../ui/Button';
import { AnimatedTitle } from '../ui/AnimatedTitle';
import { APP_CARD_IMAGES } from '../../data/appCardImages';
import { useTranslation } from '../../lib/i18n';

export default function CommonsAppSection() {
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

  return (
    <section ref={ref} className="force-dark relative isolate overflow-hidden">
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
      <div className="-z-10 absolute inset-0 bg-linear-to-r from-background/88 via-background/72 via-45% to-background/35 max-lg:bg-linear-to-b max-lg:from-background/85 max-lg:via-background/60 max-lg:via-60% max-lg:to-background/85" />

      {/* No bottom padding on the right: the phone is meant to rise out of the
          band's lower edge rather than float in the middle of it. */}
      <div className="container pt-20 lg:pt-28">
        <div className="grid grid-cols-12 items-end gap-6">
          <div className="col-span-full pb-20 text-foreground max-lg:text-center lg:col-span-5 lg:pb-28">
            <AnimatedTitle
              as="h2"
              className="mb-5 text-heading-responsive-lg lg:text-[4rem] lg:leading-[1.05]"
            >
              {t('home.commonsTitle')}
            </AnimatedTitle>
            <p className="max-w-[500px] text-lg leading-relaxed opacity-80 lg:text-xl max-lg:mx-auto">
              {t('home.commonsDescription')}
            </p>

            <div className="mt-10 flex flex-col gap-5 max-lg:items-center lg:mt-12">
              <p className="max-w-[530px] text-sm leading-relaxed opacity-80">
                {t('home.commonsDetails')}
              </p>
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
                <Button href="/commons/" variant="inverse" className="min-h-11">
                  {t('common.learnMore')}
                  <span className="sr-only"> Commons</span>
                </Button>
              </div>
            </div>
          </div>

          <motion.div
            style={reduce ? undefined : { y: phoneY }}
            className="col-span-full self-end max-lg:mt-4 lg:col-span-6 lg:col-start-7"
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
    </section>
  );
}
