import { useEffect, useRef, useState } from 'react';
import { Button } from '@oxy.so/bloom/button';
import { AnimatedTitle } from '../ui/AnimatedTitle';
import { markBrand } from '../../lib/trademark';
import '../../styles/astro-template.css';

// Captures and landscapes are original WebPs from OxyHQ/Astro under
// apps/site/src/assets/{shots,hero}. Link the release list so a new
// version does not leave a stale installer URL on this page.
const repository = 'https://github.com/OxyHQ/Astro';

const layouts = [
  {
    name: 'Sidebar',
    image: 'address-sidebar',
    description:
      'Move the address bar beside your tabs to give the page the full height of the window.',
    alt: 'Astro with the address in the sidebar, above the open tabs',
  },
  {
    name: 'Toolbar',
    image: 'address-toolbar',
    description: 'Keep the address at the top and your open tabs in a single list on the left.',
    alt: 'The same article in Astro with the address above the page',
  },
  {
    name: 'Split view',
    image: 'split',
    description:
      'Drag a tab onto a page to see both at once. Arrange up to three panes side by side or in a stack.',
    alt: 'A developer reference and a Wikipedia article side by side in one Astro window',
  },
] as const;

function LayoutPreview() {
  const [layout, setLayout] = useState(0);
  const active = layouts[layout];
  return (
    <section id="layouts" className="astro-band bg-card scroll-mt-28">
      <div className="container grid items-center gap-10 lg:grid-cols-[2fr_3fr] lg:gap-16">
        <div>
          <h2 className="oxy-title max-w-[12ch]">Make room for the page.</h2>
          <fieldset aria-label="Preview a browser layout" className="mt-8 flex flex-wrap gap-2">
            {layouts.map(({ name }, index) => (
              <Button
                key={name}
                tone="neutral"
                pressed={layout === index}
                appearance={layout === index ? 'solid' : 'outline'}
                asChild
              >
                <button
                  type="button"
                  aria-controls="astro-example"
                  onClick={() => setLayout(index)}
                >
                  {name}
                </button>
              </Button>
            ))}
          </fieldset>
          <p
            id="astro-example"
            aria-live="polite"
            className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground lg:min-h-32"
          >
            {active.description}
          </p>
        </div>
        <div className="astro-previews">
          {layouts.map(({ name, image, alt }, index) => (
            <img
              key={name}
              src={`/images/astro/${image}.webp`}
              alt={alt}
              width={image === 'split' ? 2880 : 2720}
              height={image === 'split' ? 1800 : 1720}
              aria-hidden={layout !== index}
              className="astro-window"
              loading="lazy"
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function AstroLanding() {
  return (
    <article className="text-foreground">
      <section className="astro-intro relative isolate">
        <picture className="absolute inset-0 -z-10">
          <source media="(max-width: 700px)" srcSet="/images/astro/morning-tall-637.webp" />
          <img
            alt=""
            fetchPriority="high"
            src="/images/astro/morning-laptop-1493.webp"
            className="size-full object-cover object-bottom"
          />
        </picture>
        <div className="container flex flex-col items-center text-center">
          <p className="flex items-center gap-2 font-medium">
            <span aria-hidden="true" className="astro-mark size-6 bg-current" /> Astro for Mac
          </p>
          <AnimatedTitle
            as="h1"
            className="mt-6 max-w-[17ch] text-balance font-display text-page tracking-[-0.045em]"
          >
            A browser with a little more space.
          </AnimatedTitle>
          <p className="mt-5 max-w-[32rem] text-balance text-base leading-relaxed md:text-lg">
            {
              markBrand(
                'Oxy',
                'Put tabs in the sidebar, read two pages together and keep trackers out with Astro, a Chromium browser from Oxy.',
              )[0]
            }
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button asChild tone="neutral" size="lg" appearance="solid">
              <a href={`${repository}/releases`}>View Mac releases</a>
            </Button>
            <Button asChild tone="neutral" size="lg" appearance="outline">
              <a href="#layouts">Try the layouts</a>
            </Button>
          </div>
          <img
            src="/images/astro/window.webp"
            alt="Astro showing The Hay Wain with tabs pinned to a slim sidebar"
            width={2880}
            height={1800}
            className="astro-window mt-12 w-full max-w-[58rem] md:mt-16"
            fetchPriority="high"
          />
        </div>
      </section>
      <LayoutPreview />
      <section className="astro-band bg-background">
        <div className="container grid gap-x-16 gap-y-16 md:grid-cols-2">
          <div>
            <div className="astro-plate bg-secondary/10">
              <img
                className="astro-window"
                src="/images/astro/profile-personal.webp"
                alt="A new tab in the plum Personal profile"
                width={2880}
                height={1800}
                loading="lazy"
              />
            </div>
            <h2 className="mt-8 font-display text-4xl tracking-tight">A space for each profile</h2>
            <p className="mt-4 max-w-lg text-pretty text-lg leading-relaxed text-muted-foreground">
              Swipe the sidebar to switch between work and home. Each profile has its own logins,
              browsing history, extensions and color.
            </p>
          </div>
          <div>
            <div className="astro-plate bg-primary/15">
              <img
                className="astro-window"
                src="/images/astro/privacy.webp"
                alt="Astro settings with ad, tracker and cookie banner blocking enabled"
                width={1640}
                height={1280}
                loading="lazy"
              />
            </div>
            <h2 className="mt-8 font-display text-4xl tracking-tight">Fewer interruptions</h2>
            <p className="mt-4 max-w-lg text-pretty text-lg leading-relaxed text-muted-foreground">
              Astro includes uBlock Origin. Choose whether to block ads, trackers and cookie banners
              in Privacy &amp; Security.
            </p>
          </div>
        </div>
      </section>
      <section className="astro-band bg-surface">
        <div className="container flex flex-wrap items-center justify-between gap-8">
          <div>
            <h2 className="oxy-title">Astro for Mac</h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Free and open source. For Apple silicon Macs running macOS 14 or later.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild tone="neutral" size="lg" appearance="solid">
              <a href={`${repository}/releases`}>View Mac releases</a>
            </Button>
            <Button asChild tone="neutral" size="lg" appearance="outline">
              <a href={repository}>Explore the code</a>
            </Button>
          </div>
        </div>
      </section>
    </article>
  );
}

// Mercaria uses the original video hero independently of the Astro landing.
const primaryButton =
  'reset interactable-alt select-none [-webkit-user-drag:none] outline-none font-medium transition-[background-color,border-color,color,opacity] duration-300 ease-out font-sans text-center items-center justify-center leading-loose whitespace-nowrap disabled:cursor-default disabled:opacity-50 data-[state=open]:opacity-80 text-inverse border border-transparent h-10 text-base cursor-pointer inline-flex rounded-full bg-button-bg hover:opacity-80 px-4 marketing-cta-shimmer text-box-edge-cap-alphabetic text-box-trim-both';
function useAstroMotion() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    root.classList.add('astro-motion-ready');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const revealItems = [...root.querySelectorAll<HTMLElement>('[data-astro-reveal]')];

    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      for (const item of revealItems) item.classList.add('astro-is-visible');
      return;
    }

    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('astro-is-visible');
          revealObserver.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.08 },
    );

    for (const item of revealItems) revealObserver.observe(item);

    return () => revealObserver.disconnect();
  }, []);

  return rootRef;
}

function useHeroVideoScroll(scrollStart?: number) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    const scene = sceneRef.current;
    const hero = heroRef.current;
    if (!video || !scene || !hero || scrollStart === undefined) return;

    let introFrame = 0;
    let scrollFrame = 0;
    let introComplete = false;
    let sceneTop = 0;
    let scrollRange = 0;
    let releaseDistance = 0;
    let scrubOrigin = 0;
    let geometryDirty = true;

    const clamp = (value: number, minimum: number, maximum: number) =>
      Math.max(minimum, Math.min(maximum, value));

    const measureScene = () => {
      sceneTop = scene.getBoundingClientRect().top + window.scrollY;
      scrollRange = Math.max(0, scene.offsetHeight - hero.offsetHeight);
      releaseDistance = Math.min(120, window.innerHeight * 0.12);
      geometryDirty = false;
    };

    const updateFromScroll = () => {
      scrollFrame = 0;
      if (!introComplete || !Number.isFinite(video.duration)) return;

      if (geometryDirty) measureScene();

      const startTime = clamp(scrollStart, 0, video.duration);
      const extendedScrollRange = scrollRange + releaseDistance;
      const sceneScroll = clamp(window.scrollY - sceneTop, 0, extendedScrollRange);
      const availableRange = Math.max(0, extendedScrollRange - scrubOrigin);
      const progress =
        availableRange === 0
          ? Number(sceneScroll >= extendedScrollRange)
          : clamp((sceneScroll - scrubOrigin) / availableRange, 0, 1);
      video.currentTime = clamp(
        startTime + (video.duration - startTime) * progress,
        startTime,
        video.duration,
      );
    };

    const requestScrollUpdate = () => {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(updateFromScroll);
    };

    const finishIntro = () => {
      measureScene();
      scrubOrigin = clamp(window.scrollY - sceneTop, 0, scrollRange + releaseDistance);
      video.pause();
      video.currentTime = clamp(scrollStart, 0, video.duration);
      introComplete = true;
      requestScrollUpdate();
    };

    const watchIntro = () => {
      if (video.currentTime >= scrollStart || video.ended) {
        finishIntro();
        return;
      }
      introFrame = window.requestAnimationFrame(watchIntro);
    };

    const startIntro = () => {
      video.currentTime = 0;
      void video.play().catch(() => undefined);
      introFrame = window.requestAnimationFrame(watchIntro);
    };

    const handleResize = () => {
      geometryDirty = true;
      requestScrollUpdate();
    };

    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) startIntro();
    else video.addEventListener('loadedmetadata', startIntro, { once: true });

    window.addEventListener('scroll', requestScrollUpdate, { passive: true });
    window.addEventListener('resize', handleResize);

    return () => {
      video.removeEventListener('loadedmetadata', startIntro);
      window.removeEventListener('scroll', requestScrollUpdate);
      window.removeEventListener('resize', handleResize);
      if (introFrame) window.cancelAnimationFrame(introFrame);
      if (scrollFrame) window.cancelAnimationFrame(scrollFrame);
      video.pause();
    };
  }, [scrollStart]);

  return { heroRef, sceneRef, videoRef };
}

interface AstroPageContentProps {
  heroBackgroundVideo: string;
  heroVideoScrollStart?: number;
  heroIconSrc: string;
  heroIconAlt: string;
  heroTitle: string;
  heroTitleClassName?: string;
  heroSubtitle: string;
  centerHeroContent?: boolean;
  heroCtaLabel: string;
  heroCtaHref: string;
  showHeroPlatformAvailability: false;
  showHeroBrowserMockup: false;
  heroOnly: true;
}

function VideoHero({
  heroBackgroundVideo,
  heroVideoScrollStart,
  heroIconSrc,
  heroIconAlt,
  heroTitle,
  heroTitleClassName = '',
  heroSubtitle,
  centerHeroContent = false,
  heroCtaLabel,
  heroCtaHref,
}: AstroPageContentProps) {
  const motionRootRef = useAstroMotion();
  const { heroRef, sceneRef, videoRef: heroVideoRef } = useHeroVideoScroll(heroVideoScrollStart);
  const heroSection = (
    <section
      ref={heroRef}
      className={`relative isolate h-[760px] w-full overflow-hidden bg-inverse md:h-[860px] lg:h-[95vh] lg:max-h-[960px]${heroVideoScrollStart === undefined ? '' : ' astro-video-scroll-hero'}`}
      data-color-scheme="dark"
      data-header-color-mode="dark"
    >
      <video
        ref={heroVideoRef}
        src={heroBackgroundVideo}
        aria-label={heroTitle}
        className="astro-hero-background pointer-events-none absolute inset-x-0 bottom-0 h-[1100px] w-full object-cover object-bottom"
        autoPlay
        loop={heroVideoScrollStart === undefined}
        muted
        playsInline
        preload="auto"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[140px] bg-gradient-to-t from-background/45 via-background/15 to-transparent"
      />
      <div
        className={`relative container flex h-full flex-col items-center text-center${centerHeroContent ? ' justify-center' : ' pt-28 md:pt-32 lg:pt-36'}`}
      >
        <div data-astro-reveal className="relative z-10 flex flex-col items-center">
          <div className="mb-8 h-auto group w-20 md:w-24">
            <img
              alt={heroIconAlt}
              src={heroIconSrc}
              className="h-auto w-full rounded-[24%]"
              width={1024}
              height={1024}
            />
          </div>
          <AnimatedTitle
            as="h1"
            className={`nimbus-headline-xl max-w-[880px] text-balance text-box-edge-cap-alphabetic text-box-trim-both text-light ${heroTitleClassName}`}
          >
            {heroTitle}
          </AnimatedTitle>
          <p className="nimbus-headline-2xs mt-8 max-w-[620px] text-balance text-box-edge-cap-alphabetic text-box-trim-both text-light">
            {heroSubtitle}
          </p>
          <a href={heroCtaHref} className={`${primaryButton} mt-8`}>
            {heroCtaLabel}
          </a>
        </div>
      </div>
    </section>
  );

  return (
    <div ref={motionRootRef} className="astro-template relative bg-base">
      {heroVideoScrollStart === undefined ? (
        heroSection
      ) : (
        <div ref={sceneRef} data-video-scroll-scene className="astro-video-scroll-scene">
          {heroSection}
        </div>
      )}
    </div>
  );
}

export default function AstroPageContent(props: AstroPageContentProps | { heroOnly?: false }) {
  return props.heroOnly ? <VideoHero {...props} /> : <AstroLanding />;
}
