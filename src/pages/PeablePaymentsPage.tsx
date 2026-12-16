import { useRef, useState } from 'react';
import PageShell from '../components/layout/PageShell';
import ScrollChapters from '../components/sections/ScrollChapters';
import { checkoutScenes } from '../components/peable/checkoutScenes';
import { PeableProductPreview } from '../components/peable/PeableMedia';
import { PeableScope, PeableButton } from '../components/peable/PeableTheme';
import { usePeableMotion } from '../components/peable/usePeableMotion';
import { peableImages as images } from '../components/peable/assets';
import {
  Arrow,
  PeableActions,
  PeableLink,
  PeableQuestions,
  displayTitle,
} from '../components/peable/PeableShared';

const steps = [
  {
    title: 'Share the workshop',
    kind: 'link',
    copy: 'A pottery studio sends a customer a payment link for one place in a clay workshop.',
  },
  {
    title: 'Review the order',
    kind: 'checkout',
    copy: 'The customer opens checkout, reviews the $25 total and selects a card for this example.',
  },
  {
    title: 'Confirm the booking',
    kind: 'orbit',
    copy: 'The studio checks that the payment has succeeded in Orbit before reserving the place.',
  },
] as const;

function CheckoutTour() {
  const [step, setStep] = useState(0);
  const active = steps[step];
  return (
    <section
      id="devices"
      aria-label="Example order"
      aria-roledescription="carousel"
      className="bg-background"
    >
      <div className="container grid items-center gap-10 py-16 md:grid-cols-2 md:py-28">
        <div>
          <p className="mb-5 font-medium text-muted-foreground">Test mode · No money moves</p>
          <h2 className={displayTitle}>One workshop, one order.</h2>
          <div aria-live="polite" aria-atomic="true" className="mt-10 min-h-40">
            <p className="text-sm tabular-nums text-muted-foreground">
              {step + 1} / {steps.length}
            </p>
            <h3 className="mt-3 text-2xl font-medium">{active.title}</h3>
            <p className="mt-3 max-w-md leading-relaxed text-muted-foreground">{active.copy}</p>
          </div>
          <div className="mt-6 flex gap-3">
            <PeableButton
              iconOnly
              appearance="outline"
              aria-label="Previous step"
              onClick={() => setStep((step + steps.length - 1) % steps.length)}
            >
              <Arrow direction="left" />
            </PeableButton>
            <PeableButton
              iconOnly
              appearance="outline"
              aria-label="Next step"
              onClick={() => setStep((step + 1) % steps.length)}
            >
              <Arrow />
            </PeableButton>
          </div>
        </div>
        <div className="mx-auto w-full max-w-[30rem]">
          <div className="peable-enter" key={active.kind}>
            <PeableProductPreview kind={active.kind} />
          </div>
        </div>
      </div>
    </section>
  );
}

export default function PeablePaymentsPage() {
  const root = useRef<HTMLElement>(null);
  usePeableMotion(root);
  return (
    <PageShell
      className="peable-theme bg-background text-foreground"
      seo={{
        title: 'Peable Payments',
        description:
          'Explore Peable checkout, payment links and in-person payments in a test example. Check how to prepare for live payments.',
        canonicalPath: '/peable/payments/',
      }}
      mainClassName="flex-1"
    >
      <article ref={root} className="peable-page bg-card text-foreground">
        <section className="container py-16 text-center md:py-24">
          <p className="mb-6 font-medium text-muted-foreground">Peable Payments</p>
          <h1 className="peable-display mx-auto max-w-[18ch] text-balance text-[clamp(2.75rem,6.5vw,5.5rem)]">
            A checkout that fits your business.
          </h1>
          <div className="mt-8">
            <PeableActions centered />
          </div>
          <div data-motion-stagger className="mt-16 grid grid-cols-3 gap-2 sm:gap-5">
            {[images.tile3, images.tile9, images.tile15].map((src) => (
              <img
                key={src}
                src={src}
                alt=""
                className="aspect-[4/5] w-full rounded-xl object-cover md:aspect-square"
              />
            ))}
          </div>
          <PeableLink className="mt-8" to="#devices">
            Follow a sample order
          </PeableLink>
        </section>
        <CheckoutTour />
        <section id="ways-to-pay" className="container py-16 md:py-28">
          <h2 className={`${displayTitle} mb-12 md:mb-20`}>Where customers pay</h2>
          <ScrollChapters
            chapters={checkoutScenes.map((scene) => ({
              title: scene.name,
              body: (
                <>
                  <p>{scene.copy}</p>
                  <PeableLink className="mt-6" to={scene.guide}>
                    {scene.label}
                  </PeableLink>
                </>
              ),
              artwork: (
                <div className="peable-chapter">
                  <PeableProductPreview kind={scene.kind} />
                </div>
              ),
            }))}
          />
        </section>
        <PeableScope mode="dark">
          <section id="availability" className="peable-dark bg-background text-foreground">
            <div className="container grid gap-8 py-16 md:grid-cols-2 md:py-28">
              <h2 className={displayTitle}>Before you go live</h2>
              <div className="max-w-lg">
                <p className="text-lg leading-relaxed">
                  Explore checkout and simulated readers in test mode. Live payments for businesses
                  outside Oxy require approval. Talk to the team about coverage, fees and
                  onboarding.
                </p>
                <p className="mt-5 leading-relaxed text-muted-foreground">
                  The previews illustrate an example order. This page does not take payments or
                  deposits, sell hardware or offer a bank account.
                </p>
                <div className="mt-8 flex flex-wrap gap-6">
                  <PeableLink to="/developers/docs/peable/going-live/">
                    Read the launch checklist
                  </PeableLink>
                  <PeableLink to="/contact/sales/">Contact the team</PeableLink>
                </div>
              </div>
            </div>
          </section>
        </PeableScope>
        <PeableQuestions />
      </article>
    </PageShell>
  );
}
