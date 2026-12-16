import { Button } from '@oxy.so/bloom/button';
import { FaqList } from '../sections/FaqSection';
import { PeableScope, PeableButton } from './PeableTheme';
import { Children, useRef, type ReactNode } from 'react';
import { Link } from '../../lib/navigation';
import { peableImages as images } from './assets';
import './peable.css';

export const pageContainer = 'container';
export const displayTitle = 'peable-display text-[38px] md:text-[56px] lg:text-[64px]';

export function PeableLink({
  children,
  to = '/peable/payments/',
  className = '',
}: {
  children: ReactNode;
  to?: string;
  className?: string;
}) {
  return (
    <Link
      to={to}
      className={`inline-block text-sm underline decoration-current/40 underline-offset-4 transition-opacity hover:opacity-60 ${className}`}
    >
      {children}
    </Link>
  );
}

export function PeableActions({
  centered = false,
  hero = false,
}: {
  centered?: boolean;
  hero?: boolean;
}) {
  return (
    <div className={`flex flex-wrap gap-3 ${centered ? 'justify-center' : ''}`}>
      <Button asChild appearance="outline" tone="neutral" size="lg">
        <Link to={hero ? '#hardware' : '/peable/payments/#availability'}>
          {hero ? 'Explore Peable' : 'Check availability'}
        </Link>
      </Button>
      <Button asChild appearance="solid" tone="accent" size="lg">
        <Link to={hero ? '/peable/payments/' : '/contact/sales/'}>
          {hero ? 'Explore payments' : 'Talk to our team'}
        </Link>
      </Button>
    </div>
  );
}

export function Arrow({ direction = 'right' }: { direction?: 'left' | 'right' }) {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={direction === 'left' ? 'rotate-180' : ''}
    >
      <path d="M4 12h15M13 5l7 7-7 7" />
    </svg>
  );
}

export function Carousel({
  children,
  label,
  itemClassName = 'w-[82%] md:w-[32%]',
  className = '',
  fullBleed = false,
}: {
  children: ReactNode[];
  label: string;
  itemClassName?: string;
  className?: string;
  fullBleed?: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  function move(direction: number) {
    const element = track.current;
    if (!element) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const distance =
      direction * ((element.firstElementChild?.getBoundingClientRect().width ?? 400) + 20);
    const rtl = getComputedStyle(element).direction === 'rtl';
    element.scrollBy({
      left: rtl ? -distance : distance,
      behavior: reduced ? 'instant' : 'smooth',
    });
  }
  return (
    <section className={className} aria-label={label} aria-roledescription="carousel">
      <div
        ref={track}
        className={`peable-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto ${fullBleed ? 'peable-carousel-full' : ''}`}
      >
        {Children.map(children, (child) => (
          <div className={`shrink-0 snap-start ${itemClassName}`}>{child}</div>
        ))}
      </div>
      <div className={`mt-6 flex gap-3 ${fullBleed ? pageContainer : ''}`}>
        <PeableButton
          type="button"
          aria-label={`Previous ${label}`}
          onClick={() => move(-1)}
          appearance="outline"
          iconOnly
          className="size-11 rounded-full"
        >
          <Arrow direction="left" />
        </PeableButton>
        <PeableButton
          type="button"
          aria-label={`Next ${label}`}
          onClick={() => move(1)}
          appearance="outline"
          iconOnly
          className="size-11 rounded-full"
        >
          <Arrow />
        </PeableButton>
      </div>
    </section>
  );
}

export function PeableClosing({ dark = false }: { dark?: boolean }) {
  return (
    <PeableScope mode={dark ? 'dark' : undefined}>
      <section
        data-image-trail={dark || undefined}
        className={
          dark
            ? 'peable-dark relative isolate flex min-h-[650px] items-center bg-background text-foreground'
            : 'py-24 md:py-36'
        }
      >
        {dark && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 hidden md:block"
          >
            {[
              images.tile1,
              images.tile7,
              images.tile10,
              images.tile14,
              images.tile4,
              images.tile17,
            ].map((src, i) => (
              <img
                key={src}
                data-trail-image
                src={src}
                alt=""
                loading="lazy"
                className="absolute size-[110px] rounded-2xl object-cover lg:size-[150px]"
                style={{
                  left: `${[6, 76, 15, 84, 4, 70][i]}%`,
                  top: `${[15, 9, 65, 65, 42, 42][i]}%`,
                  transform: `rotate(${[8, -8, -12, 8, -4, 12][i]}deg)`,
                }}
              />
            ))}
          </div>
        )}
        <div
          className={`${pageContainer} relative z-10 flex ${dark ? 'flex-col items-center justify-center' : 'flex-wrap items-center justify-between gap-8'}`}
        >
          <h2
            className={`${dark ? 'mb-8 max-w-[440px] text-center text-[64px] md:text-[80px]' : 'text-[48px] md:text-[64px]'} peable-display`}
          >
            {dark ? 'Build with Peable' : 'Meet Peable'}
          </h2>
          <PeableActions centered={dark} />
        </div>
      </section>
    </PeableScope>
  );
}

const peableFaqs = [
  [
    'Can I try Peable without taking a real payment?',
    'Yes. The developer guides walk through a checkout session in test mode. You can also simulate a reader when Terminal is enabled. The examples on this page never move money.',
  ],
  [
    'Which methods can customers use?',
    'Hosted checkout supports FairCoin and card payments. Available methods depend on your configuration and account. Terminal handles in-person cards separately.',
  ],
  [
    'Do I need to buy a device?',
    'A payment link or hosted checkout works in a browser. In-person card payments require Terminal and a registered reader. The reader here is an illustration.',
  ],
  [
    'How do I know an order was paid?',
    'Check the payment status in Orbit. If you run an online shop, verify the signed event on your server before fulfilling an order. Closing the checkout window alone does not confirm payment.',
  ],
  [
    'Can I go live now?',
    'Live payments for businesses outside Oxy require approval. Review the launch checklist and contact the team to confirm availability for your business.',
  ],
] as const;

export function PeableQuestions() {
  return (
    <section id="faq" className={`${pageContainer} py-20 md:py-[120px]`}>
      <h2 className="peable-display mb-12 text-4xl">Your questions, answered</h2>
      <FaqList
        idPrefix="peable-faq"
        type="multiple"
        items={peableFaqs.map(([question, answer]) => ({ question, answer }))}
        questionClassName="text-lg font-medium"
        answerClassName="max-w-3xl pb-7 pr-10 text-base leading-7 text-muted-foreground"
      />
    </section>
  );
}
