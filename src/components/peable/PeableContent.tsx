import { PeableScope, PeableButton } from './PeableTheme';
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import PeableHero from './PeableHero';
import { checkoutScenes } from './checkoutScenes';
import { PeableProductPreview } from './PeableMedia';
import { Button } from '@oxy.so/bloom/button';
import { usePeableMotion } from './usePeableMotion';
import { Link } from '../../lib/navigation';
import { peableImages as images } from './assets';
import { Carousel, PeableClosing, PeableLink, pageContainer } from './PeableShared';

const features = [
  {
    title: 'Book a workshop',
    copy: 'Create a payment link for a pottery class. Send it directly to someone who wants to join.',
    image: images.tile3,
    to: '/developers/docs/peable/payment-links/',
  },
  {
    title: 'Take recurring payments',
    copy: 'Set up a subscription for regular deliveries, like a box of fresh pastries every month.',
    image: images.tile14,
    to: '/developers/docs/peable/billing/',
  },
  {
    title: 'Handle a change of plans',
    copy: 'If a customer cancels a card order, start a full or partial refund and follow its status.',
    image: images.tile13,
    to: '/developers/docs/peable/refunds-and-disputes/',
  },
  {
    title: 'Review the day',
    copy: 'Use Orbit to look up a payment, check its status and see which order it belongs to.',
    image: images.tile1,
    to: '/developers/docs/peable/reporting/',
  },
];
const industries = [
  { title: 'Food & drink', image: images.tile8, line: 'From the first coffee to the last order.' },
  { title: 'Retail', image: images.tile6, line: 'For the shops that make a neighbourhood.' },
  { title: 'Beauty', image: images.tile4, line: 'More time for the people in your chair.' },
  { title: 'Services', image: images.tile5, line: 'Built around the work only you can do.' },
];

export default function PeableContent() {
  const root = useRef<HTMLElement>(null);
  usePeableMotion(root);
  const [feature, setFeature] = useState(0);
  const [industry, setIndustry] = useState(0);
  useEffect(() => {
    const media = gsap.matchMedia();
    media.add(
      '(max-width: 767px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)',
      () => {
        const section = root.current?.querySelector<HTMLElement>('[data-industry-section]');
        const stage = root.current?.querySelector<HTMLElement>('[data-industry-stage]');
        if (!section || !stage) return;
        section.dataset.scroll = 'true';
        const trigger = ScrollTrigger.create({
          trigger: section,
          start: 'top top+=48',
          end: 'bottom bottom',
          onUpdate: (self) => setIndustry(Math.min(3, Math.floor(self.progress * 4))),
        });
        return () => {
          trigger.kill();
          delete section.dataset.scroll;
        };
      },
    );
    return () => media.revert();
  }, []);
  return (
    <article ref={root} className="peable-page bg-card text-foreground">
      <PeableHero />

      <section
        id="hardware"
        className="container grid items-center gap-10 rounded-3xl bg-background py-12 md:grid-cols-2 md:gap-16 md:py-20"
      >
        <div>
          <p className="mb-5 font-mono text-xs uppercase tracking-[0.12em] text-muted-foreground">
            Peable by Oxy
          </p>
          <h2 className="peable-display max-w-[500px] text-[40px] md:text-[48px] lg:text-[56px]">
            One order, from checkout to receipt.
          </h2>
          <p className="mt-6 max-w-[420px] text-base leading-7 text-muted-foreground">
            Send a payment link, add checkout to your site or take a card at the counter. Follow
            each payment in Orbit, your merchant workspace.
          </p>
          <p className="mt-4 max-w-[420px] text-sm leading-6 text-muted-foreground">
            Explore in test mode. Live access for businesses outside Oxy requires approval.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-6">
            <Button asChild appearance="solid" tone="accent" size="lg">
              <Link to="/peable/payments/">Explore payments</Link>
            </Button>
            <PeableLink to="/peable/payments/#availability">Check availability</PeableLink>
          </div>
        </div>
        <div
          data-motion-stagger
          className="grid h-[360px] min-w-0 grid-cols-2 grid-rows-2 gap-3 md:h-[480px] md:gap-4"
        >
          <img
            src={images.tile2}
            alt="Florist arranging flowers in her shop"
            loading="lazy"
            className="row-span-2 size-full rounded-full object-cover"
          />
          <img
            src={images.tile7}
            alt="Baker preparing fresh bread"
            loading="lazy"
            className="size-full rounded-[2rem] object-cover"
          />
          <img
            src={images.tile10}
            alt="Barista preparing coffee for customers"
            loading="lazy"
            className="size-full rounded-[2rem] object-cover"
          />
        </div>
      </section>

      <section className="py-20 md:py-[120px]">
        <div className={`${pageContainer} mb-12`}>
          <p className="mb-5 font-mono text-xs uppercase tracking-[0.12em] text-muted-foreground">
            Illustrative previews · Test mode
          </p>
          <h2 className="peable-display text-[40px] md:text-[48px]">
            How would you like to get paid?
          </h2>
        </div>
        <Carousel label="payment previews" fullBleed itemClassName="w-[88%] sm:w-[46%] lg:w-[31%]">
          {checkoutScenes.map((item) => (
            <Link key={item.kind} to={item.guide} className="group block rounded-2xl">
              <PeableProductPreview kind={item.kind} />
              <h3 className="mt-6 text-2xl font-medium">{item.name}</h3>
              <span className="mt-5 inline-block underline decoration-current/40 underline-offset-4">
                {item.label}
              </span>
            </Link>
          ))}
        </Carousel>
      </section>

      <section className="bg-background">
        <div className="container grid items-center gap-12 py-16 md:grid-cols-2 md:py-28">
          <div>
            <p className="mb-6 font-mono text-xs uppercase tracking-[0.12em] text-muted-foreground">
              Payment tools
            </p>
            <h2 className="peable-display mb-10 max-w-[420px] text-[40px] md:text-[48px]">
              Peable in practice
            </h2>
            {features.map((item, index) => (
              <div key={item.title} className="border-b border-border">
                <h3>
                  <PeableButton
                    type="button"
                    onClick={() => setFeature(index)}
                    aria-expanded={feature === index}
                    aria-controls={`peable-feature-${index}`}
                    className="flex w-full items-center justify-between gap-3 py-5 text-left text-lg font-medium"
                  >
                    {item.title}
                    <span aria-hidden="true">{feature === index ? '−' : '+'}</span>
                  </PeableButton>
                </h3>
                <div
                  id={`peable-feature-${index}`}
                  inert={feature !== index}
                  aria-hidden={feature !== index}
                  className={`grid transition-[grid-template-rows,opacity] duration-400 ease-[cubic-bezier(0,0,0.2,1)] ${feature === index ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
                >
                  <div className="overflow-hidden">
                    <div className="pb-6">
                      <p className="mb-5 leading-relaxed text-muted-foreground">{item.copy}</p>
                      <PeableLink to={item.to}>Discover more</PeableLink>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="peable-image-stack">
            {features.map((item, index) => (
              <img
                key={item.image}
                src={item.image}
                alt=""
                aria-hidden={feature !== index}
                loading="lazy"
                className={`aspect-square w-full rounded-2xl object-cover ${feature === index ? 'opacity-100' : 'opacity-0'}`}
              />
            ))}
          </div>
        </div>
      </section>

      <PeableScope mode="dark">
        <div className="peable-dark bg-background text-foreground">
          <section data-industry-section className="py-20 md:py-[120px]">
            <div className={`${pageContainer} mb-12`}>
              <p className="mb-5 font-mono text-xs uppercase tracking-[0.12em] text-muted-foreground">
                For the work you do
              </p>
              <h2 className="peable-display text-[40px] md:text-[48px]">
                Big ideas. Everyday businesses.
              </h2>
            </div>
            <div
              data-industry-stage
              className="container flex flex-col gap-4 md:h-[620px] md:flex-row"
            >
              {industries.map((item, index) => (
                <PeableButton
                  key={item.title}
                  type="button"
                  onClick={() => setIndustry(index)}
                  onPointerEnter={() => setIndustry(index)}
                  onFocus={() => setIndustry(index)}
                  aria-expanded={industry === index}
                  className={`peable-industry-card group relative min-h-[110px] overflow-hidden text-center transition-[flex] duration-400 ease-[cubic-bezier(0,0,0.2,1)] md:min-w-0 ${industry === index ? 'min-h-[400px] md:flex-[3.2]' : 'md:flex-1'}`}
                >
                  <img
                    src={item.image}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 size-full object-cover"
                  />
                  <span className="absolute inset-0 bg-background/65" />
                  <span className="peable-industry-copy relative flex h-full w-full min-w-0 flex-col items-center justify-center gap-6">
                    <span className="peable-industry-title font-medium">{item.title}</span>
                    {industry === index && (
                      <span className="peable-industry-line peable-display max-w-[360px]">
                        {item.line}
                      </span>
                    )}
                  </span>
                </PeableButton>
              ))}
            </div>
          </section>
          <PeableClosing dark />
        </div>
      </PeableScope>
    </article>
  );
}
