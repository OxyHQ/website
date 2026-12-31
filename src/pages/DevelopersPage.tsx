import { useMemo, useState, type ReactNode } from 'react';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { RiBankCardLine } from '@oxy.so/bloom/icons/RiBankCardLine';
import { RiCheckLine } from '@oxy.so/bloom/icons/RiCheckLine';
import { RiCodeLine } from '@oxy.so/bloom/icons/RiCodeLine';
import { RiPlugLine } from '@oxy.so/bloom/icons/RiPlugLine';
import { RiSmartphoneLine } from '@oxy.so/bloom/icons/RiSmartphoneLine';
import { RiSparklingLine } from '@oxy.so/bloom/icons/RiSparklingLine';
import AvailabilityBadge from '../components/ai/platform/AvailabilityBadge';
import type { ContourShape } from '../components/brand/ContourArt';
import DocsHero from '../components/docs/DocsHero';
import { DocsInstall } from '../components/docs/DocsInstall';
import { buildSidebar, DocsPackageSidebar } from '../components/docs/DocsPackageSidebar';
import DocsSubNav from '../components/docs/DocsSubNav';
import { getPackageLogo } from '../components/docs/getPackageLogo';
import PageShell from '../components/layout/PageShell';
import { AnimatedTitle } from '../components/ui/AnimatedTitle';
import Button from '../components/ui/Button';
import { consoleLinks, OXY_INFERENCE_AVAILABILITY } from '../data/ai/taxonomy';
import { developerKits, developerResources, signInGuides } from '../data/developers';
import { isPubliclyListable } from '../lib/ai/availability';
import { Link } from '../lib/navigation';
import { markBrand } from '../lib/trademark';
import './DevelopersPage.css';

type Kit = (typeof developerKits)[number];
const categoryShapes = {
  'ui-library': 'bloom',
  sdk: 'diamond',
  app: 'spark',
  service: 'ripple',
} as const;
const kitVisuals: Record<string, { shape: ContourShape; icon: ReactNode }> = {
  core: { shape: 'spark', icon: <RiCodeLine fill="currentColor" size={20} /> },
  services: { shape: 'diamond', icon: <RiSmartphoneLine fill="currentColor" size={20} /> },
  bloom: { shape: 'bloom', icon: <BloomMark /> },
};

function DevelopersHero({ shape }: { shape: ContourShape }) {
  const [title, lead] = markBrand(
    'Oxy',
    'Build with Oxy',
    'Add sign-in to your app, build interfaces with Bloom or make your first API request.',
  );
  return (
    <DocsHero shape={shape}>
      <AnimatedTitle
        as="h1"
        grow={false}
        className="text-heading-lg-fluid font-medium tracking-tight text-foreground"
      >
        {title}
      </AnimatedTitle>
      <p className="mx-auto mt-(--oxy-heading-gap) max-w-[44ch] text-balance text-body-xl text-muted-foreground">
        {lead}
      </p>
      <div className="oxy-actions justify-center">
        <Button responsive href={consoleLinks.root}>
          Open Oxy Console <RiArrowRightUpLine fill="currentColor" size={17} aria-hidden />
        </Button>
        <Link to="/developers/docs/" className="developer-link">
          Browse the docs <RiArrowRightLine fill="currentColor" size={18} aria-hidden />
        </Link>
      </div>
    </DocsHero>
  );
}

function BloomMark() {
  return <img alt="" src={getPackageLogo('bloom')} width={22} height={22} />;
}

function InstallKit({ kit, onChange }: { kit: Kit; onChange: (kit: Kit) => void }) {
  return (
    <section className="developer-section" aria-labelledby="install-heading">
      <div>
        <h2 id="install-heading">Install an SDK</h2>
        <fieldset className="developer-kits">
          <legend className="sr-only">Development stack</legend>
          {developerKits.map((option) => (
            <label key={option.id}>
              <input
                className="sr-only"
                type="radio"
                name="development-stack"
                value={option.id}
                checked={kit.id === option.id}
                onChange={() => onChange(option)}
              />
              <span className="developer-kit-icon" aria-hidden>
                {kitVisuals[option.id]?.icon}
              </span>
              {option.name}
              <RiCheckLine fill="currentColor" size={18} aria-hidden />
            </label>
          ))}
        </fieldset>
      </div>

      <div className="min-w-0">
        {/* Keep the package manager selected when moving between SDKs. */}
        <div dir="ltr" className="min-w-0 overflow-x-auto">
          <DocsInstall packageName={kit.packages} />
        </div>
        <div className="developer-instructions" aria-live="polite" aria-atomic="true">
          {developerKits.map((option) => (
            <div key={option.id} aria-hidden={kit.id !== option.id}>
              <p>{option.summary}</p>
              <Link to={option.href} className="developer-link">
                {option.guide} <RiArrowRightLine fill="currentColor" size={18} aria-hidden />
              </Link>
            </div>
          ))}
        </div>
      </div>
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
    <Link to={href} className="developer-guide">
      <span className="developer-guide-mark" aria-hidden>
        {icon}
      </span>
      <span>
        <span className="flex flex-wrap items-center gap-2 text-body-lg font-medium tracking-tight">
          {title}
          {badge}
        </span>
        <span className="mt-1 block text-pretty text-body-md text-muted-foreground">
          {description}
        </span>
      </span>
      <RiArrowRightLine fill="currentColor" size={18} aria-hidden />
    </Link>
  );
}

function SignInGuide() {
  return (
    <section className="developer-section" aria-labelledby="sign-in-heading">
      <div>
        <h2 id="sign-in-heading">Sign in with Oxy</h2>
        <p>Let people use their Oxy account in your app.</p>
      </div>
      <ol className="developer-steps">
        {signInGuides.map((guide, index) => (
          <li key={guide.href}>
            <GuideLink {...guide} icon={index + 1} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function Integrations() {
  return (
    <section className="developer-section" aria-labelledby="integrations-heading">
      <div>
        <h2 id="integrations-heading">Integrations</h2>
        <p>Explore the components and services you can use in your project.</p>
      </div>
      <div className="developer-integrations">
        <GuideLink
          title="Bloom components"
          description="Try a component and copy its code."
          href="/developers/docs/bloom/components/"
          icon={<BloomMark />}
        />
        <GuideLink
          title="Peable Checkout"
          description="Take a test payment on a hosted checkout page."
          href="/developers/docs/peable/quickstart/"
          icon={<RiBankCardLine fill="currentColor" size={20} />}
        />
        <GuideLink
          title="Oxy MCP"
          description="Connect your MCP client to Oxy and make a first tool call."
          href="/developers/docs/mcp/quickstart/"
          icon={<RiPlugLine fill="currentColor" size={20} />}
        />
        {isPubliclyListable(OXY_INFERENCE_AVAILABILITY) && (
          <GuideLink
            title="Oxy Inference"
            description="Read a sample request and see how access works."
            href="/ai/inference/#quickstart"
            icon={<RiSparklingLine fill="currentColor" size={20} />}
            badge={<AvailabilityBadge availability={OXY_INFERENCE_AVAILABILITY} />}
          />
        )}
      </div>
    </section>
  );
}

export default function DevelopersPage() {
  const sections = useMemo(() => buildSidebar(), []);
  const [kit, selectKit] = useState(developerKits[0]);
  const [preview, setPreview] = useState<ContourShape>();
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
        <DocsPackageSidebar
          sections={sections}
          onCategoryPreview={(category) => setPreview(category && categoryShapes[category])}
        />
        <main className="developer-home min-w-0 w-full py-6">
          <DevelopersHero shape={preview ?? kitVisuals[kit.id]?.shape ?? 'spark'} />
          <div className="developer-content container">
            <InstallKit kit={kit} onChange={selectKit} />
            <SignInGuide />
            <Integrations />
            <nav className="developer-resources" aria-label="Developer resources">
              {developerResources.map(({ title, href }) => (
                <Link key={href} to={href} className="developer-link">
                  {title}
                  {href.startsWith('https:') && (
                    <RiArrowRightUpLine fill="currentColor" size={15} aria-hidden />
                  )}
                </Link>
              ))}
            </nav>
          </div>
        </main>
      </div>
    </PageShell>
  );
}
