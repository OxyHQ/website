import type { CSSProperties, ReactNode } from 'react';
import { Link } from '../../lib/navigation';
import type { BloomDemoName } from './BloomPreview';

export const BLOOM_COMPONENTS_PATH = '/developers/docs/bloom/components/';
export const BLOOM_INSTALL_COMMAND = 'bun add @oxy.so/bloom';

const DOCS = BLOOM_COMPONENTS_PATH;
type BloomOpeningText = (
  key: 'eyebrow' | 'title' | 'for' | 'description' | 'install' | 'components' | 'interactive',
) => string;

/** Existing Remix glyphs in an HTML-only frame, independent of the demo runtime. */
const OPENING_ICONS = {
  code: 'M24 12L18.3431 17.6569L16.9289 16.2426L21.1716 12L16.9289 7.75736L18.3431 6.34315L24 12ZM2.82843 12L7.07107 16.2426L5.65685 17.6569L0 12L5.65685 6.34315L7.07107 7.75736L2.82843 12ZM9.78845 21H7.66009L14.2116 3H16.3399L9.78845 21Z',
  grid: 'M21 3C21.5523 3 22 3.44772 22 4V20C22 20.5523 21.5523 21 21 21H3C2.44772 21 2 20.5523 2 20V4C2 3.44772 2.44772 3 3 3H21ZM11 13H4V19H11V13ZM20 13H13V19H20V13ZM11 5H4V11H11V5ZM20 5H13V11H20V5Z',
};

function BloomOpeningIcon({ name = 'code' }: { name?: keyof typeof OPENING_ICONS }) {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={OPENING_ICONS[name]} />
    </svg>
  );
}

export function BloomOpeningPlaceholder({ label }: { label?: string }) {
  return <div className="bloom-preview-placeholder" aria-label={label} />;
}

function BloomOpeningActions({ text }: { text: BloomOpeningText }) {
  return (
    <>
      <a
        href="#install"
        className="bloom-opening-action border border-transparent bg-primary text-primary-foreground"
      >
        {text('install')}
      </a>
      <Link
        to={DOCS}
        className="bloom-opening-action gap-1.5 border border-border text-text-secondary"
      >
        <BloomOpeningIcon name="grid" />
        {text('components')}
      </Link>
    </>
  );
}

/** These are the desktop and mobile opening grids that also wrap the live demos. */
export function BloomLandingOpening({
  text,
  example,
  animateTitle = false,
  actions,
  preview,
}: {
  text: BloomOpeningText;
  example: string;
  animateTitle?: boolean;
  actions?: ReactNode;
  preview?: (name: BloomDemoName) => ReactNode;
}) {
  return (
    <>
      <div
        className="landing-grain pointer-events-none absolute inset-x-0 top-0 h-[1900px]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[620px] overflow-hidden"
        aria-hidden
      >
        <div
          data-bloom-opening-glow="blue"
          className="landing-glow absolute -top-10 right-[30%] h-[420px] w-[70px] rotate-6"
        />
        <div
          data-bloom-opening-glow="rose"
          className="landing-glow absolute -top-10 right-[21%] h-[420px] w-[60px] -rotate-3"
        />
      </div>
      <section
        data-bloom-opening
        className="relative mx-auto flex w-full max-w-[980px] flex-col items-start px-5 pt-[17px] text-left sm:items-center sm:px-6 sm:pt-[54px] sm:text-center"
      >
        <Link
          className="lg-host group relative mb-5 inline-flex items-center gap-2 rounded-full border border-border-button-default bg-background-primary-default py-1 pr-3 pl-1.5 text-body-medium text-text-secondary shadow-xs sm:mb-6"
          to={DOCS}
        >
          <span className="rounded-full bg-background-secondary-default px-2 py-0.5 text-[11px] leading-4 font-semibold tracking-wide">
            Bloom UI
          </span>
          {text('eyebrow')}
        </Link>
        <h1 className="w-full max-w-full text-[36px] leading-[43px] font-medium tracking-[-0.02em] text-text-primary sm:text-[72px] sm:leading-[84px]">
          <span className="block">{text('title')}</span>
          <span className="flex w-full justify-start sm:justify-center">
            <span className="flex max-w-full items-baseline justify-start sm:inline-flex sm:justify-center">
              <span className="shrink-0">{text('for')}&nbsp;</span>
              <span
                key={example}
                className="landing-hero-dither-character relative flex min-w-0 flex-1 flex-wrap gap-x-[0.25em] sm:inline-flex sm:flex-none sm:flex-nowrap"
                data-bloom-opening-dither={animateTitle || undefined}
              >
                {example.split(' ').map((word, i) => (
                  <span key={i}>{word}</span>
                ))}
              </span>
            </span>
          </span>
        </h1>
        <p className="mt-4 max-w-[612px] text-[15px] leading-[21px] font-medium text-pretty text-text-secondary sm:mt-[25px] sm:text-headline-medium">
          {text('description')}
        </p>
        <div className="mt-4 flex w-full flex-row items-center justify-center gap-2.5 px-1 sm:mt-[25px] sm:px-0">
          {actions ?? <BloomOpeningActions text={text} />}
        </div>
      </section>
      <section
        className="relative mx-auto mt-6 w-full max-w-[1200px] px-6 sm:mt-14"
        aria-label="Bloom UI stack"
      >
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2.5 text-body-medium text-text-secondary">
          {['React', 'React Native', 'Expo', 'TypeScript'].map((name, i) => (
            <span key={name} className="inline-flex items-center gap-2">
              <BloomOpeningIcon />
              {name}
              {i < 3 && (
                <span className="ml-3 opacity-40" aria-hidden>
                  ·
                </span>
              )}
            </span>
          ))}
        </div>
      </section>

      <div className="relative mt-4 sm:mt-8">
        <section
          className="w-full overflow-x-clip"
          aria-label={preview ? text('interactive') : undefined}
          aria-hidden={preview ? undefined : true}
        >
          <div className={preview ? 'animate-landing-marquee flex w-max' : 'flex w-max'}>
            {(preview ? [0, 1] : [0]).map((copy) => (
              <div
                className="flex"
                key={copy}
                aria-hidden={copy === 1 || undefined}
                inert={copy === 1 ? true : undefined}
              >
                {(['patient', 'steps', 'sleep', 'days', 'activity', 'alerts'] as const).map(
                  (name, i) => (
                    <div
                      className="landing-reveal mr-[11px] h-[182px] w-[198px] shrink-0 overflow-hidden [contain:layout_style_paint] sm:mr-5 sm:h-[330px] sm:w-[360px]"
                      style={
                        {
                          '--landing-reveal-delay': `${i * 0.1}s`,
                        } as CSSProperties
                      }
                      key={name}
                    >
                      <div className="w-[360px] origin-top-left scale-[.55] sm:scale-100">
                        {preview ? preview(name) : <BloomOpeningPlaceholder />}
                      </div>
                    </div>
                  ),
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
      <section
        className="relative mt-2 w-full overflow-x-clip sm:mt-5"
        aria-label={preview ? text('interactive') : undefined}
        aria-hidden={preview ? undefined : true}
      >
        <div className="relative mx-auto h-[500px] sm:h-[944px]">
          <div
            className="absolute top-0 left-1/2 origin-top -translate-x-1/2 scale-50 [contain:layout] sm:scale-100"
            style={{ width: 1828, height: 944 }}
          >
            <div className="absolute flex w-[342px] flex-col gap-5" style={{ left: -86, top: 0 }}>
              <div className="landing-reveal rounded-3xl bg-background-secondary-default p-2">
                {preview ? preview('calendar') : <BloomOpeningPlaceholder />}
              </div>
              <div className="landing-reveal flex w-full items-center gap-3">
                {preview ? preview('controls') : null}
              </div>
              <div className="landing-reveal w-full">{preview ? preview('upload') : null}</div>
            </div>
            <div className="absolute flex w-[790px] flex-col gap-5" style={{ left: 276, top: 0 }}>
              <div className="landing-reveal">
                {preview ? preview('table') : <BloomOpeningPlaceholder />}
              </div>
              <div className="landing-reveal w-[657px] self-end sm:w-full">
                {preview ? preview('profile') : null}
              </div>
            </div>
            <div className="absolute flex items-start gap-5" style={{ left: 1086, top: 0 }}>
              <div className="landing-reveal h-[732px] shrink-0">
                {preview ? preview('sidebar') : <BloomOpeningPlaceholder />}
              </div>
              <div className="relative h-[944px] w-[626px] shrink-0">
                <div className="landing-reveal absolute top-[752px] -left-[246px] w-[341px] sm:top-0 sm:left-0">
                  {preview ? preview('progress') : null}
                </div>
                <div className="absolute top-0 left-[286px] flex w-[340px] flex-col items-end gap-[22px]">
                  <div className="landing-reveal w-[265px]">
                    {preview ? preview('accounts') : <BloomOpeningPlaceholder />}
                  </div>
                  <div className="landing-reveal w-full">{preview ? preview('auth') : null}</div>
                </div>
                <div className="landing-reveal absolute top-[255px] left-0 w-[266px]">
                  {preview ? preview('models') : null}
                </div>
                <div className="landing-reveal absolute top-[591px] left-0">
                  {preview ? preview('segments') : null}
                </div>
                <div className="landing-reveal absolute top-[647px] left-0 w-[180px]">
                  {preview ? preview('checks') : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
