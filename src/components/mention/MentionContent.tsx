import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { RiFlashlightLine } from '@oxy.so/bloom/icons/RiFlashlightLine';
import { RiPencilLine } from '@oxy.so/bloom/icons/RiPencilLine';
import { RiCloudLine } from '@oxy.so/bloom/icons/RiCloudLine';
import mBrushSvg from '../../assets/mention/m-brush.svg?raw';
import sky from '../../assets/mention/sky.jpg';
import logo from '../../assets/mention/logo.png';
import screenshotFeed from '../../assets/mention/screenshot-feed.webp';
import screenshotPosts from '../../assets/mention/screenshot-posts.webp';
import screenshotWatch from '../../assets/mention/screenshot-watch.webp';
import pinterestLogo from '../../assets/mention/integrations/pinterest.svg';
import discordLogo from '../../assets/mention/integrations/discord.svg';
import behanceLogo from '../../assets/mention/integrations/behance.svg';
import facebookLogo from '../../assets/mention/integrations/facebook.svg';
import threadsLogo from '../../assets/mention/integrations/threads.svg';
import instagramLogo from '../../assets/mention/integrations/instagram.svg';
import devLogo from '../../assets/mention/integrations/devdotto.svg';
import mediumLogo from '../../assets/mention/integrations/medium.svg';
import MentionPhone from './MentionPhone';
import MentionFAQ from './MentionFAQ';
import { useTranslation } from '../../lib/i18n';
import { MENTION_URL } from './copy';

/** Handles the username slot rolls through in the "your unique link" section. */
const MENTION_HANDLES: readonly string[] = [
  'aina',
  'loak',
  'zoe',
  'eike',
  'nate',
  'gabriela',
  'clara',
  'athina',
  'joan',
  'enric',
  'niko',
];

const PILL =
  'rounded-full bg-card px-7 py-3 font-display text-base font-semibold uppercase tracking-tight text-foreground shadow-xl transition-transform hover:scale-105';

/* ------------------------------------------------------------------ */
/* Building blocks                                                     */
/* ------------------------------------------------------------------ */

function Display({
  children,
  className = '',
  as: Heading = 'h2',
}: {
  children: ReactNode;
  className?: string;
  as?: 'h1' | 'h2';
}) {
  return (
    <Heading
      className={`font-display font-semibold uppercase leading-[0.95] tracking-tight text-foreground drop-shadow-lg ${className}`}
    >
      {children}
    </Heading>
  );
}

function GiantM({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`block [&_path]:fill-primary [&_svg]:block [&_svg]:size-full ${className}`}
      dangerouslySetInnerHTML={{ __html: mBrushSvg }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Hero and screenshots                                                */
/* ------------------------------------------------------------------ */

function HeroSection() {
  const { t } = useTranslation();
  return (
    <section className="relative overflow-hidden px-6 pb-[8vh] pt-32">
      <GiantM className="pointer-events-none absolute left-1/2 top-1/2 h-[104%] w-auto -translate-x-1/2 -translate-y-1/2 opacity-40" />
      <div className="container relative flex flex-col items-center gap-12 lg:flex-row lg:justify-between">
        <div className="max-w-[600px]">
          <div className="flex items-center gap-3">
            <img src={logo} alt="" className="size-12 rounded-full object-cover sm:size-14" />
            <span className="font-display text-3xl font-semibold uppercase tracking-tight text-foreground sm:text-4xl">
              Mention
            </span>
          </div>
          <Display as="h1" className="mt-4 text-left text-[clamp(2rem,4.4vw,3.6rem)]">
            {t('mentionPage.heroTitle')}
          </Display>
          <p className="mt-5 max-w-md text-lg font-semibold text-foreground sm:text-xl">
            {t('mentionPage.sentence')}.
          </p>
          <a href={MENTION_URL} className={`mt-6 inline-block ${PILL}`}>
            Mention
          </a>
        </div>
        <MentionPhone
          loading="eager"
          screenshot={{
            src: screenshotFeed,
            alt: t('mentionPage.altFeed'),
          }}
        />
      </div>
    </section>
  );
}

function ScreensSection() {
  const { t } = useTranslation();
  return (
    <section className="relative px-6 py-[8vh] text-center">
      <Display className="text-[clamp(2rem,5vw,4rem)]">
        {t('mentionPage.screensLine1')}
        <br />
        {t('mentionPage.screensLine2')}
      </Display>
      <div className="mx-auto mt-12 flex max-w-3xl flex-wrap items-start justify-center gap-10">
        <MentionPhone
          screenshot={{
            src: screenshotPosts,
            alt: t('mentionPage.altPosts'),
          }}
        />
        <MentionPhone
          screenshot={{
            src: screenshotWatch,
            alt: t('mentionPage.altWatch'),
          }}
        />
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Other sections                                                      */
/* ------------------------------------------------------------------ */

function TypographySection() {
  const { t } = useTranslation();
  return (
    <section className="relative px-6 py-[12vh] text-center">
      <Display className="mx-auto max-w-5xl text-[clamp(2.2rem,6.5vw,5.5rem)]">
        {t('mentionPage.typographyList')}
      </Display>
      <Display className="mx-auto mt-10 max-w-3xl text-[clamp(1.4rem,3.2vw,2.4rem)]">
        {t('mentionPage.typographyClosing')}
      </Display>
    </section>
  );
}

const INTEGRATIONS = [
  { src: pinterestLogo, name: 'Pinterest' },
  { src: discordLogo, name: 'Discord' },
  { src: behanceLogo, name: 'Behance' },
  { src: facebookLogo, name: 'Facebook' },
  { src: threadsLogo, name: 'Threads' },
  { src: instagramLogo, name: 'Instagram' },
  { src: devLogo, name: 'DEV' },
  { src: mediumLogo, name: 'Medium' },
] as const;

function IntegrationsSection() {
  const { t } = useTranslation();
  return (
    <section className="relative px-6 py-[8vh] text-center">
      <p className="font-display text-lg font-semibold text-foreground/90">
        {t('mentionPage.integrationsSoon')}
      </p>
      <div className="mx-auto mt-6 flex max-w-2xl flex-wrap items-center justify-center gap-4">
        {INTEGRATIONS.map(({ src, name }, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, scale: 0.6 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: i * 0.05 }}
            className="grid size-12 place-items-center rounded-full bg-card shadow-xl"
          >
            <img src={src} alt={name} draggable={false} className="size-7" />
          </motion.div>
        ))}
      </div>
    </section>
  );
}

/**
 * Vertical roll keyframes for the mention.org/@… username slot — hold on each
 * handle, then roll to the next, looping forever. Render-invariant, so built
 * once from the module constant.
 */
const ROLL = (() => {
  const names = MENTION_HANDLES;
  const N = names.length;
  const unit = 100 / (N + 1);
  const HOLD = 0.6;
  const yframes: string[] = [];
  const times: number[] = [];
  for (let i = 0; i < N; i++) {
    const y = `${(-i * unit).toFixed(3)}%`;
    yframes.push(y, y);
    times.push(i / N, (i + HOLD) / N);
  }
  yframes.push(`${(-N * unit).toFixed(3)}%`);
  times.push(1);
  return {
    yframes,
    times,
    duration: N * 1.5,
    items: [...names, names[0]],
    longest: names.reduce((a, b) => (b.length > a.length ? b : a)),
  };
})();

function UsernameRoll() {
  return (
    // The invisible handle stays in flow: it sets the width *and* the text
    // baseline (so it lines up with the prefix). The roll is layered on top and
    // clipped to a single line.
    <span className="relative inline-block whitespace-nowrap text-left text-foreground">
      <span className="invisible">{ROLL.longest}</span>
      <span className="absolute inset-0 overflow-hidden">
        <motion.span
          className="flex flex-col"
          animate={{ y: ROLL.yframes }}
          transition={{
            duration: ROLL.duration,
            times: ROLL.times,
            ease: [0.76, 0, 0.24, 1],
            repeat: Infinity,
          }}
        >
          {ROLL.items.map((h, i) => (
            <span key={i} className="block">
              {h}
            </span>
          ))}
        </motion.span>
      </span>
    </span>
  );
}

function UniqueLinkSection() {
  const { t } = useTranslation();
  return (
    <section className="relative px-6 py-[12vh]">
      <div className="text-center">
        <Display className="text-[clamp(1.8rem,4.5vw,3.4rem)]">
          {t('mentionPage.uniqueLinkTitle')}
        </Display>
        <p className="mx-auto mt-3 font-display text-sm font-semibold uppercase tracking-wide text-foreground/85">
          {t('mentionPage.uniqueLinkNote')}
        </p>
      </div>

      <div className="relative mx-auto mt-12 w-full max-w-4xl">
        <div className="mx-auto w-fit max-w-full rounded-full bg-surface px-6 py-5 shadow-xl sm:px-12 sm:py-6">
          <p
            data-sample-content
            className="flex items-baseline justify-center gap-x-[0.08em] font-display text-[clamp(1.5rem,4.5vw,3.25rem)] font-semibold leading-[1.15] tracking-tight"
          >
            <span className="text-muted-foreground">mention.org/@</span>
            <UsernameRoll />
          </p>
        </div>
      </div>
    </section>
  );
}

function JoinSection() {
  const { t } = useTranslation();
  return (
    <section className="relative flex min-h-[60vh] flex-col items-center justify-center gap-6 px-6 pb-[12vh] pt-[6vh]">
      <div className="flex items-center gap-4 text-foreground/80 sm:gap-6">
        <span aria-hidden="true" className="hidden sm:flex">
          <RiFlashlightLine width={28} height={28} fill="currentColor" />
        </span>
        <span aria-hidden="true" className="hidden sm:flex">
          <RiPencilLine width={28} height={28} fill="currentColor" />
        </span>
        <a href={MENTION_URL} className={PILL}>
          {t('mentionPage.join')}
        </a>
        <span aria-hidden="true" className="hidden -scale-x-100 sm:flex">
          <RiPencilLine width={28} height={28} fill="currentColor" />
        </span>
        <span aria-hidden="true" className="hidden sm:flex">
          <RiCloudLine width={28} height={28} fill="currentColor" />
        </span>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Root                                                                */
/* ------------------------------------------------------------------ */

export default function MentionContent() {
  return (
    <div className="relative bg-background ">
      {/* Sky — full strength in light mode, dimmed to a night sky in dark mode */}
      <div
        className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat dark:opacity-20"
        style={{
          backgroundImage: `linear-gradient(180deg, color-mix(in srgb, var(--primary) 15%, transparent), color-mix(in srgb, var(--background) 65%, transparent)), url(${sky})`,
        }}
      />
      {/* Dark wash only in dark mode */}
      <div className="pointer-events-none absolute inset-0 hidden bg-gradient-to-b from-background/40 to-background/70 dark:block" />

      <div className="relative">
        <HeroSection />
        <TypographySection />
        <ScreensSection />
        <IntegrationsSection />
        <UniqueLinkSection />
        <MentionFAQ />
        <JoinSection />
      </div>
    </div>
  );
}
