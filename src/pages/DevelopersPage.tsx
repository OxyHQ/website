import { useState, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import Lottie from 'lottie-react';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { RiBankCardLine } from '@oxy.so/bloom/icons/RiBankCardLine';
import { RiPlugLine } from '@oxy.so/bloom/icons/RiPlugLine';
import { RiSparklingLine } from '@oxy.so/bloom/icons/RiSparklingLine';
import docsHeroAnimation from '../assets/lottie/docs-hero.json';
import AvailabilityBadge from '../components/ai/platform/AvailabilityBadge';
import { DocsInstall } from '../components/docs/DocsInstall';
import { buildSidebar, DocsPackageSidebar } from '../components/docs/DocsPackageSidebar';
import DocsSubNav from '../components/docs/DocsSubNav';
import { getPackageLogo } from '../components/docs/getPackageLogo';
import PageShell from '../components/layout/PageShell';
import { AnimatedTitle } from '../components/ui/AnimatedTitle';
import Button from '../components/ui/Button';
import OptionSelect from '../components/ui/OptionSelect';
import { consoleLinks, OXY_INFERENCE_AVAILABILITY } from '../data/ai/taxonomy';
import { developerKits, developerResources, signInGuides } from '../data/developers';
import { isPubliclyListable } from '../lib/ai/availability';
import { Link } from '../lib/navigation';

function DevelopersHero() {
  const reducedMotion = useReducedMotion();
  return (
    <header className="relative isolate overflow-hidden px-6 py-14 text-center lg:pt-24">
      {/* The same artwork as Docs Overview, played once before the guides. */}
      {!reducedMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-14 left-1/2 -z-10 aspect-[652/470] w-full max-w-[652px] -translate-x-1/2 opacity-80 motion-reduce:hidden"
        >
          <Lottie
            animationData={docsHeroAnimation}
            initialSegment={[0, 280]}
            loop={false}
            className="size-full"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[color-mix(in_srgb,var(--primary)_5%,var(--background))]" />
        </div>
      )}
      <AnimatedTitle as="h1" className="text-heading-responsive-lg font-semibold text-foreground">
        Build with Oxy
      </AnimatedTitle>
      <p className="mx-auto mt-4 max-w-xl text-balance text-lg leading-relaxed text-muted-foreground">
        Give people a way to sign in with Oxy, build your interface with Bloom or connect to the
        API.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button responsive href={consoleLinks.root}>
          Open Oxy Console <RiArrowRightUpLine size={17} aria-hidden />
        </Button>
        <Button responsive variant="outline" href="/developers/docs/">
          Browse the docs
        </Button>
      </div>
    </header>
  );
}

function GuideGroup({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-4 xl:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] xl:gap-8">
      <div className="self-start xl:py-2">
        <h2 className="text-2xl font-semibold tracking-tight text-primary-text">{title}</h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function GuideLink({
  title,
  description,
  href,
  icon,
  badge,
}: {
  title: string;
  description: string;
  href: string;
  icon: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <Link
      to={href}
      className="group grid min-w-0 grid-cols-[2rem_minmax(0,1fr)_1.5rem] items-start gap-3 rounded-2xl bg-card p-4 text-card-foreground hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:transition-colors"
    >
      <span
        aria-hidden="true"
        className="grid size-8 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary-text"
      >
        {icon}
      </span>
      <span>
        <span className="flex flex-wrap items-center gap-2 font-semibold tracking-tight">
          {title}
          {badge}
        </span>
        <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
          {description}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="mt-1 grid size-6 place-items-center rounded-full bg-background text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground motion-safe:transition-colors rtl:rotate-180"
      >
        <RiArrowRightLine size={15} />
      </span>
    </Link>
  );
}

function InstallKit() {
  const [name, setName] = useState(developerKits[0].name);
  const kit = developerKits.find((item) => item.name === name) ?? developerKits[0];
  return (
    <GuideGroup
      title="Install an SDK"
      description="Choose your stack and package manager to get the install command."
    >
      <div className="rounded-2xl bg-card p-3 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <OptionSelect
            className="w-full max-w-xs"
            label="Development stack"
            value={kit.name}
            onValueChange={setName}
            options={developerKits.map(({ name }) => ({ value: name, label: name }))}
          />
          <Link
            to={kit.href}
            className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          >
            {kit.guide}{' '}
            <span className="rtl:rotate-180" aria-hidden>
              <RiArrowRightLine size={16} />
            </span>
          </Link>
        </div>
        <div dir="ltr" className="min-w-0 overflow-x-auto">
          <DocsInstall packageName={kit.packages} />
        </div>
        <p role="status" className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {kit.summary}
        </p>
      </div>
    </GuideGroup>
  );
}

function Integrations() {
  return (
    <GuideGroup
      title="Integrations"
      description="Add a checkout, connect tools or explore an API example."
    >
      <div className="grid gap-2 sm:grid-cols-2">
        <GuideLink
          title="Bloom components"
          description="Try a component and copy its code."
          href="/developers/docs/bloom/components/"
          icon={
            <img
              alt=""
              src={getPackageLogo('bloom')}
              width={32}
              height={32}
              className="rounded-full"
            />
          }
        />
        <GuideLink
          title="Peable Checkout"
          description="Take a test payment on a hosted checkout page."
          href="/developers/docs/peable/quickstart/"
          icon={<RiBankCardLine size={18} />}
        />
        <GuideLink
          title="Oxy MCP"
          description="Connect your MCP client to Oxy and make a first tool call."
          href="/developers/docs/mcp/quickstart/"
          icon={<RiPlugLine size={18} />}
        />
        {isPubliclyListable(OXY_INFERENCE_AVAILABILITY) && (
          <GuideLink
            title="Oxy Inference"
            description="Read a sample request and see how access works."
            href="/ai/inference/#quickstart"
            icon={<RiSparklingLine size={18} />}
            badge={<AvailabilityBadge availability={OXY_INFERENCE_AVAILABILITY} />}
          />
        )}
      </div>
    </GuideGroup>
  );
}

export default function DevelopersPage() {
  return (
    <PageShell
      seo={{
        title: 'Developers',
        description:
          'Start building with Oxy. Set up sign-in, explore Bloom components, make an API request or learn about Oxy Inference.',
        canonicalPath: '/developers',
      }}
      className="docs-theme bg-background"
      mainClassName="relative flex-1 bg-[color-mix(in_srgb,var(--primary)_5%,var(--background))] text-foreground antialiased"
      mainAsDiv
    >
      <DocsSubNav />
      <div className="flex w-full flex-col lg:flex-row">
        <DocsPackageSidebar sections={buildSidebar()} />
        <main className="min-w-0 grow">
          <DevelopersHero />
          <div className="container space-y-10 pb-16 lg:space-y-14">
            <GuideGroup
              title="Sign in with Oxy"
              description="Let people use their Oxy account in your app."
            >
              <ol className="grid gap-2 md:grid-cols-3 lg:grid-cols-1 min-[90rem]:grid-cols-3">
                {signInGuides.map((guide, index) => (
                  <li key={guide.href} className="grid min-w-0">
                    <GuideLink {...guide} icon={index + 1} />
                  </li>
                ))}
              </ol>
            </GuideGroup>
            <InstallKit />
            <Integrations />
            <nav
              aria-label="Developer resources"
              className="flex flex-wrap justify-center gap-x-6 gap-y-1 text-sm font-medium"
            >
              {developerResources.map(({ title, href }) => (
                <Link
                  key={href}
                  to={href}
                  className="inline-flex min-h-11 items-center gap-1 text-primary-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {title}{' '}
                  {href.startsWith('https:') && <RiArrowRightUpLine size={15} aria-hidden />}
                </Link>
              ))}
            </nav>
          </div>
        </main>
      </div>
    </PageShell>
  );
}
