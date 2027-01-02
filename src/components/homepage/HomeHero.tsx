import { useEffect, useRef, useState } from 'react';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { Link } from '../../lib/navigation';
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { useHero, useNewsroomPosts, type HeroMediaRef } from '../../api/hooks';
import { usePageChromeStore } from '../../stores/pageChromeStore';
import { useTranslation } from '../../lib/i18n';
import { AnimatedTitle } from '../ui/AnimatedTitle';
import { LANDING_FILM } from '../../data/landingMedia';
import {
  HOME_HERO_NEWS_BACKDROP,
  HOME_HERO_NEWS_SCRIM,
  HOME_HERO_POSTER,
  HOME_HERO_POSTER_SIZES,
  HOME_HERO_POSTER_SRCSET,
  HOME_HERO_TITLE,
  HOME_HERO_TITLE_INSET,
} from '../../lib/homeFirstPaint';

/* ──────────────────────────────────────────────
 * HomeHero
 *
 * Two viewports tall, with one viewport of it pinned. The top band is 60svh
 * and the bottom 40svh; the left 70% carries the headline and the ambient
 * video, the right 30% a panel that grows to swallow the whole hero as you
 * scroll.
 *
 * The timeline runs to 2, not to 1. Everything morphs between 0 and 1 — the
 * headline and the left columns leave upward, the right panel expands, its
 * copy scales back to 1 and walks to the centre — and then between 1 and 2 that
 * copy alone travels back down to its own origin. A single 0→1 progress reads
 * as one continuous slide and feels nothing like it.
 *
 * Desktop only: below 1024px there is no room for a 70/30 split, so the same
 * markup lays out as a stacked hero with no scroll effect — headline, the
 * panel's copy at a size that reads as secondary, the featured post, and the
 * video taking whatever height is left over.
 * ──────────────────────────────────────────── */

const IMG_HERO = '/images/hero';

/** The video's own first frame. The still below the panel is a different picture. */
const PANEL_POSTER = LANDING_FILM.poster;

/**
 * The panel's copy, one line per element: each is centred on its own.
 *
 * From the charter's own opening — Oxy exists to build practical alternatives
 * to systems that exploit people, and technology is its first instrument, not
 * its final boundary. So the last line says where the work starts rather than
 * claiming the whole of it is software.
 */
/*
 * Read left to right as the charter reads: people first, what grows out of
 * that, and the scale it is meant to reach. The raised fist was the fifth
 * candidate and is left out on purpose — a single skin tone on a fist reads as
 * a specific signal rather than as "everyone".
 */
const DESKTOP_MOTION = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)';
const SCROLL_CTA_TOP_THRESHOLD = 32;
const SCROLL_CTA_SCROLL_DISTANCE = 80;

gsap.registerPlugin(ScrollTrigger, useGSAP);

function heroMediaUrl(ref: HeroMediaRef | undefined): string {
  if (!ref) return '';
  if (typeof ref === 'string') return ref;
  return ref.thumbnails?.lg || ref.url || '';
}

export default function HomeHero() {
  const { t, locale } = useTranslation();
  const { data: hero } = useHero();
  const setHeroVisible = usePageChromeStore((s) => s.setHeroVisible);
  const reduce = useMediaQuery('(prefers-reduced-motion: reduce)');
  const desktopMotion = useMediaQuery(DESKTOP_MOTION);
  const [heroInView, setHeroInView] = useState(false);
  const [appsInView, setAppsInView] = useState(false);
  const [loadPanelVideo, setLoadPanelVideo] = useState(false);
  const { scrollY } = useScroll();
  const cueVisibility = useTransform(scrollY, (y) =>
    y >= SCROLL_CTA_TOP_THRESHOLD ? 'hidden' : 'visible',
  );
  const scrollCtaY = useTransform(
    scrollY,
    [0, SCROLL_CTA_TOP_THRESHOLD],
    [0, SCROLL_CTA_SCROLL_DISTANCE],
  );

  const title =
    locale === 'en' ? hero?.title || t('home.heroTitleDefault') : t('home.heroTitleDefault');
  const sentences = [
    t('home.heroPanelSentence1'),
    t('home.heroPanelSentence2'),
    t('home.heroPanelSentence3'),
  ];
  const panelSentenceSignature = sentences.join('|');
  const panelIcons = [
    { src: `${IMG_HERO}/emoji-handshake.png`, alt: t('home.heroIconHandshake') },
    { src: `${IMG_HERO}/emoji-seedling.png`, alt: t('home.heroIconSeedling') },
    { src: `${IMG_HERO}/emoji-globe.png`, alt: t('home.heroIconGlobe') },
  ];
  const poster = heroMediaUrl(hero?.backgroundPoster) || HOME_HERO_POSTER;
  const usesDefaultPoster = poster === HOME_HERO_POSTER;

  const sectionRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const leftTopRef = useRef<HTMLDivElement>(null);
  const leftBottomRef = useRef<HTMLDivElement>(null);
  const rightTopRef = useRef<HTMLDivElement>(null);
  const rightTopInnerRef = useRef<HTMLDivElement>(null);
  const panelCopyRef = useRef<HTMLDivElement>(null);
  const panelBackdropRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const arrowsRef = useRef<HTMLButtonElement>(null);
  const newsRef = useRef<HTMLDivElement>(null);

  /*
   * The cue is also the control: it scrolls to where the pin lets go, which is
   * the far end of the morph. Native smooth scrolling, so the scrubbed timeline
   * follows it frame for frame — and `auto` for anyone who asked for less
   * motion, since the whole point of the trip is the animation.
   */
  const scrollToApps = () => {
    const target = document.getElementById('home-apps');
    if (!target) return;
    document.getElementById('home-apps-title')?.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'start' });
  };

  useEffect(() => {
    const target = document.getElementById('home-apps');
    if (!target) return;

    const observer = new IntersectionObserver(([entry]) => setAppsInView(entry.isIntersecting), {
      rootMargin: '0px 0px 144px 0px',
      threshold: 0.01,
    });
    observer.observe(target);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!desktopMotion || loadPanelVideo) return;
    const activate = () => setLoadPanelVideo(true);
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    for (const event of events)
      window.addEventListener(event, activate, { once: true, passive: true });
    return () => {
      for (const event of events) window.removeEventListener(event, activate);
    };
  }, [desktopMotion, loadPanelVideo]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !loadPanelVideo || !desktopMotion) return;
    if (!heroInView) {
      video.pause();
      return;
    }
    void video.play().catch(() => {
      // Playback can be blocked or interrupted. The poster is the same first frame.
    });
  }, [desktopMotion, heroInView, loadPanelVideo]);

  useGSAP(
    () => {
      const section = sectionRef.current;
      const sticky = stickyRef.current;
      const heading = titleRef.current;
      const leftTop = leftTopRef.current;
      const leftBottom = leftBottomRef.current;
      const rightTop = rightTopRef.current;
      const rightTopInner = rightTopInnerRef.current;
      const copy = panelCopyRef.current;
      const backdrop = panelBackdropRef.current;
      const arrows = arrowsRef.current;
      const news = newsRef.current;

      if (!section || !sticky || !heading || !leftTop || !leftBottom) return;
      if (!rightTop || !rightTopInner || !copy || !backdrop || !arrows || !news) return;

      const animated = [
        heading,
        leftTop,
        leftBottom,
        rightTop,
        rightTopInner,
        copy,
        backdrop,
        arrows,
        news,
      ];
      let timeline: gsap.core.Timeline | null = null;

      /*
       * Where the panel's copy has to end up. Measured, never assumed: the
       * sentences are `nowrap` at a size the 30% column cannot hold, so the
       * scale that fits them is whatever the ratio happens to be — and each
       * line's own offset is what centres it independently of the others.
       */
      const sentences = gsap.utils.toArray<HTMLElement>('[data-hero-sentence]', copy);
      const icons = gsap.utils.toArray<HTMLElement>('[data-hero-icon]', copy);
      const measure = () => {
        const stickyBox = sticky.getBoundingClientRect();
        const copyBox = copy.getBoundingClientRect();

        return {
          width: stickyBox.width,
          scale: rightTop.clientWidth / copyBox.width,
          x: (stickyBox.width - Math.floor(copyBox.width)) * 0.5,
          y: -(stickyBox.height - Math.floor(copyBox.height)) * 0.5,
          sentenceX: sentences.map((sentence) => {
            const box = sentence.getBoundingClientRect();
            return (copyBox.width - (box.width + (box.left - copyBox.left) * 2)) * 0.5;
          }),
        };
      };

      const build = () => {
        timeline?.revert();
        timeline?.kill();
        // Measuring under the previous timeline's transforms would compound
        // them into the new one.
        gsap.set(animated, { clearProps: 'all' });

        const geometry = measure();

        timeline = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top',
            end: 'bottom',
            scrub: true,
            invalidateOnRefresh: true,
          },
        });

        timeline
          // Pinning the measured width first: the column collapses to 0 beside
          // it, and a percentage width would collapse with it.
          .set(heading, { width: heading.offsetWidth })
          .to(heading, { y: '-50svh', duration: 1 }, 0)
          .to([leftTop, leftBottom], { width: 0, y: '-50svh', duration: 1 }, 0)
          .to(rightTopInner, { width: geometry.width, height: '100svh', duration: 1 }, 0)
          .fromTo(
            copy,
            { x: 0, y: 0, scale: geometry.scale },
            { scale: 1, x: geometry.x, y: geometry.y, duration: 1 },
            0,
          )
          .fromTo(backdrop, { opacity: 1 }, { opacity: 0, duration: 1 }, 0)
          .to(sentences, { x: (index: number) => geometry.sentenceX[index], duration: 1 }, 0)
          .fromTo(arrows, { y: '0%' }, { y: '-100%', duration: 1 }, 0)
          .fromTo(news, { y: '0%' }, { y: '100%', duration: 1 }, 0)
          // Reversing the scroll reverses the icons from their current positions.
          .to(icons, { yPercent: 0, duration: 0.4, stagger: 0.05, ease: 'power2.out' }, 0.25)
          // The second half, and the reason this reads as two moves rather than
          // one: the copy alone comes back down while everything else is done.
          .to(copy, { y: '0%', duration: 1 }, 1);
        timeline.scrollTrigger?.refresh();
      };

      const media = gsap.matchMedia();

      media.add(DESKTOP_MOTION, () => {
        // A delayed stagger only initialises its first item until the first
        // scroll. Give every icon the same origin, including on a resize.
        gsap.set(icons, { y: 0, yPercent: 100 });
        build();

        // Observe untransformed sizes. This also catches webfont changes without
        // resetting every scroller when only the browser chrome has moved.
        const targets = [sticky, ...sentences];
        const sizes = () => targets.flatMap((el) => [el.offsetWidth, el.offsetHeight]);
        let previous = sizes();
        const resize = new ResizeObserver(() => {
          const next = sizes();
          if (next.every((value, index) => value === previous[index])) return;
          previous = next;
          build();
        });
        for (const element of targets) resize.observe(element);

        return () => {
          resize.disconnect();
          timeline?.revert();
          timeline?.kill();
          timeline = null;
        };
      });

      return () => media.revert();
    },
    {
      scope: sectionRef,
      dependencies: [locale, title, panelSentenceSignature],
      revertOnUpdate: true,
    },
  );

  return (
    <motion.section
      ref={sectionRef}
      className="block w-full bg-background max-lg:min-h-svh motion-safe:lg:min-h-[200svh]"
      onViewportEnter={() => {
        setHeroVisible(true);
        setHeroInView(true);
      }}
      onViewportLeave={() => {
        setHeroVisible(false);
        setHeroInView(false);
      }}
      viewport={{ amount: 0 }}
    >
      <AnimatePresence initial={false}>
        {heroInView && !reduce && !appsInView && (
          <div className="pointer-events-none fixed inset-x-0 bottom-7 z-40 flex justify-center px-4">
            <motion.button
              type="button"
              onClick={scrollToApps}
              aria-label={t('one.exploreApps')}
              style={{ y: scrollCtaY, visibility: cueVisibility }}
              className="pointer-events-auto inline-flex cursor-pointer animate-[hero-scroll-cta_2.2s_cubic-bezier(0.22,1,0.36,1)_infinite] items-center gap-2.5 rounded-full bg-white px-4 py-2.5 text-caption font-medium text-black shadow-lg motion-reduce:animate-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground"
            >
              <span>{t('one.exploreApps')}</span>
              <ScrollArrow
                delay={0}
                className="text-black"
                sizeClass="size-[18px]"
                animated={false}
              />
            </motion.button>
          </div>
        )}
      </AnimatePresence>
      <div className="w-full max-w-none px-0 motion-safe:lg:min-h-[200svh]">
        <div
          ref={stickyRef}
          className="motion-safe:sticky top-0 flex h-auto overflow-hidden bg-background max-lg:min-h-svh max-lg:flex-col lg:min-h-svh lg:flex-wrap"
        >
          {/* Top band — 60svh */}
          <div className="flex w-full max-lg:flex-1 max-lg:pt-28 lg:h-[max(60svh,22rem)]">
            <div ref={leftTopRef} className="w-full shrink-0 lg:w-[70%]">
              <div className="flex size-full flex-col justify-end">
                <div ref={titleRef} className={HOME_HERO_TITLE_INSET}>
                  <AnimatedTitle static as="h1" className={HOME_HERO_TITLE}>
                    {title}
                  </AnimatedTitle>
                  <p className="mt-5 max-w-[620px] text-pretty text-body-md text-muted-foreground">
                    {t('home.heroCompanyParagraph')}
                  </p>
                </div>

                {/*
                The panel and the news column have nowhere to go on a phone, so
                they read here instead — one step down in size, because on this
                width they sit under the headline rather than beside it.
              */}
                <div className="flex flex-col items-start gap-6 px-[var(--layout-gutter)] pb-8 pt-6 lg:hidden">
                  <div className="flex flex-col items-start text-body-lg text-muted-foreground">
                    {sentences.map((sentence) => (
                      <p key={sentence}>{sentence}</p>
                    ))}
                  </div>

                  <div className="flex w-full flex-col gap-2">
                    <p className="font-mono text-label-sm uppercase text-muted-foreground">
                      {t('home.heroNewsroom')}
                    </p>
                    <FeaturedNews />
                  </div>
                </div>
              </div>
            </div>

            <div ref={rightTopRef} className="hidden w-full max-w-[30%] lg:block">
              <div
                ref={rightTopInnerRef}
                className="relative z-[5] flex size-full items-end justify-start bg-background"
              >
                {/*
                No width here on purpose. As a flex item holding `nowrap`
                sentences it takes its max-content width, which is far wider
                than the 30% column — and that ratio IS the scale the timeline
                starts from.
              */}
                <div
                  ref={panelCopyRef}
                  data-hero-panel-copy
                  className="relative z-[5] flex origin-bottom-left flex-col items-start justify-end p-20 antialiased will-change-transform"
                >
                  <div className="hidden w-full justify-center gap-4 lg:flex">
                    {panelIcons.map((icon) => (
                      <div key={icon.src} className="flex size-14 overflow-hidden">
                        <img
                          data-hero-icon
                          src={icon.src}
                          alt={icon.alt}
                          width={160}
                          height={160}
                          loading="lazy"
                          decoding="async"
                          className="block size-full object-contain will-change-transform"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-col items-start">
                    {sentences.map((sentence) => (
                      <p
                        key={sentence}
                        data-hero-sentence
                        className="block whitespace-nowrap text-section leading-display tracking-[-0.045em] will-change-transform"
                      >
                        {sentence}
                      </p>
                    ))}
                  </div>
                </div>

                {/*
                The video sits UNDER the layer that fades out, so it is revealed
                by the panel opening rather than by a tween of its own: one
                fade, one thing to keep in step. The scrim over it is what keeps
                the copy readable once it is showing.

              */}
                <div inert className="pointer-events-none absolute inset-0 z-[3] overflow-hidden">
                  {loadPanelVideo && desktopMotion ? (
                    <video
                      ref={videoRef}
                      loop
                      muted
                      playsInline
                      preload="none"
                      poster={PANEL_POSTER}
                      className="size-full object-cover"
                    >
                      <source src={LANDING_FILM.src} type="video/mp4" />
                    </video>
                  ) : (
                    <img
                      src={PANEL_POSTER}
                      alt=""
                      aria-hidden="true"
                      className="size-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-background/55" />
                </div>

                <div
                  ref={panelBackdropRef}
                  className="pointer-events-none absolute left-0 top-0 z-[4] size-full bg-surface"
                />
              </div>
            </div>
          </div>

          {/* Bottom band — 40svh */}
          <div className="flex w-full max-lg:h-[32svh] lg:h-[40svh]">
            <div
              ref={leftBottomRef}
              className="h-full w-full shrink-0 will-change-transform lg:w-[70%]"
            >
              <div className="relative flex size-full items-center justify-center">
                {/*
                The still, not the video. The CMS still holds both, so this is
                one element away from moving again.

                A hero tall rather than a cell tall, hanging out of the bottom of
                its own cell. The cell rises half a viewport during the morph,
                and a picture that ended at the cell's edge would take the floor
                with it and leave the space below empty.
              */}
                <img
                  src={poster}
                  srcSet={usesDefaultPoster ? HOME_HERO_POSTER_SRCSET : undefined}
                  sizes={usesDefaultPoster ? HOME_HERO_POSTER_SIZES : undefined}
                  alt=""
                  aria-hidden="true"
                  className="absolute left-0 top-0 z-[2] h-full w-full object-cover lg:h-svh"
                  width={1920}
                  height={1080}
                  fetchPriority="high"
                />
              </div>
            </div>

            {/*
            Thirty per cent at rest, and it TAKES the width the column beside it
            gives up — a fixed `max-w-[30%]` would hold its size while that
            column collapsed and leave a growing strip of nothing along the
            band's right edge.
          */}
            <div className="hidden w-[30%] grow lg:block">
              <div className="relative z-[3] hidden size-full flex-col justify-end overflow-hidden lg:flex">
                {/*
                Fixed to the cell, not to the two blocks inside it: those slide
                out on scroll and the picture has to stay where it is.
              */}
                <img
                  src={HOME_HERO_NEWS_BACKDROP}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 -z-10 size-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
                {/* Heavier at the foot, where the card and the label sit. */}
                <div
                  aria-hidden="true"
                  className={`absolute inset-0 -z-10 ${HOME_HERO_NEWS_SCRIM}`}
                />

                <button
                  ref={arrowsRef}
                  type="button"
                  onClick={scrollToApps}
                  aria-label={t('one.exploreApps')}
                  className="absolute start-0 top-0 hidden w-fit cursor-pointer flex-col gap-2 p-10 transition-opacity will-change-transform hover:opacity-70 lg:flex"
                >
                  <ScrollArrow delay={0} />
                  <ScrollArrow delay={0.18} />
                  <ScrollArrow delay={0.36} />
                </button>

                {/*
                Sits on the cell's floor, and the floor is the viewport's at rest.
                The support launcher is fixed in that corner, so the block keeps
                its clearance below the card: a flow-sized gap would instead ride
                up whenever the cell is shorter than the arrows and the card
                together, which is why the arrows are out of the flow above.
              */}
                <div className="flex w-full justify-end">
                  <div
                    ref={newsRef}
                    className="relative flex w-full flex-col gap-2 px-10 pt-10 pb-[var(--support-launcher-clearance)] will-change-transform"
                  >
                    <p className="font-mono text-label-sm uppercase text-muted-foreground">
                      {t('home.heroNewsroom')}
                    </p>
                    <FeaturedNews />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}

function ScrollArrow({
  delay,
  className = 'text-foreground',
  sizeClass = 'size-4',
  animated = true,
}: {
  delay: number;
  className?: string;
  sizeClass?: string;
  animated?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`relative block ${sizeClass} ${animated ? 'motion-safe:animate-[hero-scroll-arrow_1.5s_ease-in-out_infinite]' : ''} ${className}`}
      style={{ animationDelay: `${delay}s` }}
    >
      <svg aria-hidden="true" viewBox="0 0 30 30" fill="none">
        <path
          d="M13.0013 2.99951L17.001 2.99951L17.001 18.9978L20.9942 18.9978V22.998L16.9945 22.998V18.9978H13.0091L13.0091 22.998H9.00934L9.00934 18.9978H13.0013L13.0013 2.99951Z"
          fill="currentColor"
        />
        <path d="M21.0007 14.9989H25.0005V18.9991H21.0007V14.9989Z" fill="currentColor" />
        <path d="M5.00049 14.9989L9.00023 14.9989V18.9991H5.00049V14.9989Z" fill="currentColor" />
        <path d="M13.0013 22.9993H17.001L17.001 26.9995H13.0013V22.9993Z" fill="currentColor" />
      </svg>
    </span>
  );
}

function FeaturedNews() {
  const { t } = useTranslation();
  const { data } = useNewsroomPosts({ limit: 1 });
  const post = data?.posts?.[0];
  if (!post)
    return (
      <Link
        className="inline-flex min-h-11 items-center text-lg underline underline-offset-4"
        to="/newsroom"
      >
        {t('home.buildLinkNewsroom')}
      </Link>
    );

  return (
    <div className="flex w-full overflow-hidden bg-background">
      <Link
        to={`/newsroom/${post.slug}`}
        className="flex w-full min-w-0 items-center justify-between gap-4 p-2 transition-colors hover:bg-foreground/5"
      >
        {post.coverImage ? (
          <img
            src={post.coverImage}
            srcSet={post.coverImageSrcSet}
            sizes={post.coverImageSrcSet ? '64px' : undefined}
            alt=""
            className="size-16 shrink-0 object-cover"
            width={128}
            height={128}
            loading="lazy"
            decoding="async"
          />
        ) : null}
        <p className="line-clamp-2 w-full min-w-0 text-body-lg leading-heading">{post.title}</p>
      </Link>
    </div>
  );
}
