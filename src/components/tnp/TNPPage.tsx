import { useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { Link } from '../../lib/navigation';
import Button from '../ui/Button';
import PageSection from '../layout/PageSection';
import ScrollChapters from '../sections/ScrollChapters';
import ResourceLinksSection from '../sections/ResourceLinksSection';

const examples = ['studio', 'radio', 'garden'];
const register = 'https://tnp.network/register';

// Equal-area points on a sphere, projected once. Only the two outside layers
// move on scroll. No timer, canvas loop or per-point scroll handlers.
const points = Array.from({ length: 1152 }, (_, i) => {
  const y = 1 - (2 * i + 1) / 1152;
  const r = Math.sqrt(1 - y * y);
  const phi = i * Math.PI * (3 - Math.sqrt(5));
  const z = r * Math.sin(phi);
  return {
    x: r * Math.cos(phi) * 236,
    y: y * 236,
    radius: 1.9 + z * 1.25,
    opacity: 0.48 + z * 0.41,
  };
});

function NamespaceHero({ name, onChange }: { name: string; onChange: (name: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useMediaQuery('(prefers-reduced-motion: reduce)');
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const angle = useTransform(scrollYProgress, [0, 1], [-12, 46]);
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1.35]);
  const y = useTransform(scrollYProgress, [0, 1], ['0%', '16%']);
  return (
    <div ref={ref} className="overflow-clip">
      <PageSection spacing="none" innerClassName="tnp-intro">
        <div className="relative z-10">
          <p className="mb-5 text-lg font-medium tracking-tight text-primary">
            TNP · The Network Protocol
          </p>
          <h1 className="oxy-display">A name for your corner of the web.</h1>
          <p className="oxy-copy mt-(--oxy-heading-gap) text-muted-foreground">
            Give your project a short .ox address. People with TNP can visit it in their usual
            browser.
          </p>
          <div className="oxy-actions">
            <Button href={register} responsive>
              Register a name
            </Button>
            <Button href="/tnp/install" variant="outline" responsive>
              Set up TNP
            </Button>
          </div>
        </div>
        <div className="tnp-globe">
          <motion.svg
            aria-hidden="true"
            viewBox="-250 -250 500 500"
            className="absolute inset-0 size-full text-primary"
            style={reduce ? undefined : { rotate: angle, scale, y }}
          >
            {points.map((point, index) => (
              <circle
                key={index}
                cx={point.x}
                cy={point.y}
                r={point.radius}
                opacity={point.opacity}
                fill="currentColor"
              />
            ))}
          </motion.svg>
          <div className="tnp-preview">
            <p className="text-sm font-medium text-muted-foreground">Example address</p>
            <p className="tnp-name" aria-live="polite" aria-atomic="true">
              <span key={name}>{name}</span>
              <span className="text-primary">.ox</span>
            </p>
            <fieldset aria-label="Choose an example name" className="flex justify-center gap-1">
              {examples.map((example) => (
                <button
                  type="button"
                  key={example}
                  aria-pressed={name === example}
                  className="min-h-11 cursor-pointer rounded-full px-3 text-sm font-medium hover:bg-card focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                  onClick={() => onChange(example)}
                >
                  {example}
                </button>
              ))}
            </fieldset>
          </div>
        </div>
      </PageSection>
    </div>
  );
}

function AddressStudy({ name, step }: { name: string; step: number }) {
  return (
    <div className="tnp-study" data-step={step}>
      <div className="tnp-record">
        <div className="flex items-center justify-between text-sm">
          <span>{['TNP registry', 'DNS records', 'Browser'][step]}</span>
          <span>Example</span>
        </div>
        <div className="tnp-record-name">
          {name}
          <span>.ox</span>
        </div>
        {step === 0 && <p>Oxy account</p>}
        {step === 1 && (
          <div className="flex justify-between gap-2 font-mono">
            <span>A</span>
            <span>@</span>
            <span>203.0.113.10</span>
          </div>
        )}
        {step === 2 && <p>Resolved with TNP</p>}
      </div>
    </div>
  );
}

export default function TNPContent() {
  const [name, setName] = useState(examples[0]);
  const steps = [
    {
      title: 'Choose a name.',
      body: 'Sign in to the TNP registry with Oxy to check availability and register your .ox domain. Public endings like .com and .app stay with their existing registries.',
    },
    {
      title: 'Point it at your project.',
      body: 'Add an address record in your dashboard. You can also set up aliases, mail records and subdomains for separate parts of a project.',
    },
    {
      title: 'Open it on your device.',
      body: 'Set up the TNP resolver on each device that needs to visit .ox addresses. Your existing DNS provider still handles public websites by default.',
    },
  ];
  return (
    <>
      <NamespaceHero name={name} onChange={setName} />
      <PageSection tone="surface">
        <h2 className="oxy-title mb-14">How a name becomes a destination.</h2>
        <ScrollChapters
          chapters={steps.map((step, index) => ({
            ...step,
            artwork: <AddressStudy name={name} step={index} />,
          }))}
        />
      </PageSection>
      <PageSection
        className="bg-primary text-primary-foreground"
        innerClassName="grid items-center gap-8 lg:grid-cols-2"
      >
        <h2 className="oxy-title">Your own DNS rules.</h2>
        <div>
          <p className="oxy-copy">
            Block a distracting site or point an address to a local server on your devices. Review
            each redirect before it takes effect.
          </p>
          <Link className="oxy-link mt-(--oxy-action-gap)" to="/developers/docs/tnp/dns-rules">
            Explore personal rules <span aria-hidden="true">→</span>
          </Link>
        </div>
      </PageSection>
      <ResourceLinksSection
        title="Start with TNP"
        groups={[
          {
            title: 'Get connected',
            links: [
              { label: 'Set up your device', href: '/tnp/install' },
              { label: 'Register a name', href: register, external: true },
            ],
          },
          {
            title: 'For developers',
            links: [
              { label: 'Read the documentation', href: '/developers/docs/tnp' },
              { label: 'Explore the client SDK', href: '/developers/docs/tnp/sdk' },
              { label: 'View the source', href: 'https://github.com/OxyHQ/tnp', external: true },
            ],
          },
        ]}
      />
    </>
  );
}
