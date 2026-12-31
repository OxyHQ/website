import type { CSSProperties } from 'react';
import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { RiDropLine } from '@oxy.so/bloom/icons/RiDropLine';
import { RiFloodLine } from '@oxy.so/bloom/icons/RiFloodLine';
import { RiPlantLine } from '@oxy.so/bloom/icons/RiPlantLine';
import { RiTeamLine } from '@oxy.so/bloom/icons/RiTeamLine';
import { initiativeAreas, participation } from '../../data/initiative';
import { Link } from '../../lib/navigation';
import { sector, point } from '../horizon/geometry';
import PageSection from '../layout/PageSection';
import SectionHeading from '../layout/SectionHeading';
import ScrollChapters from '../sections/ScrollChapters';
import Button from '../ui/Button';
import InitiativeLandscape from './InitiativeLandscape';
import { markBrand } from '../../lib/trademark';

const symbols = {
  community: RiTeamLine,
  agriculture: RiPlantLine,
  water: RiDropLine,
  environment: RiFloodLine,
};

// Reuse Horizon's polar geometry, but keep each quadrant a native link so
// touch scrolling, keyboard navigation and deep links work before React mounts.
const quadrants = initiativeAreas.map((area, index) => {
  const start = 180 + index * 90;
  const onLeft = index === 0 || index === 3;
  const onTop = index < 2;
  return {
    area,
    Icon: symbols[area.id],
    viewBox: `${onLeft ? -400 : 0} ${onTop ? -400 : 0} 400 400`,
    shape: sector(243, 380, start + 1, start + 89),
    stripe: sector(235, 240, start + 1, start + 89),
    ticks: Array.from({ length: 29 }, (_, i) => {
      const angle = start + (i + 1) * 3;
      return `M${point(369, angle)} L${point(i % 5 === 4 ? 341 : 355, angle)}`;
    }).join(' '),
  };
});

function InitiativeMap() {
  const [title, lead] = markBrand(
    'Oxy',
    'The Oxy Initiative',
    'We help communities turn local ideas into projects. Pick an area to see how one could start.',
  );
  return (
    <section className="initiative-intro" id="who-we-are" aria-labelledby="initiative-title">
      <div className="initiative-wheel">
        <div className="initiative-hub">
          <h1 className="oxy-display" id="initiative-title">
            {title}
          </h1>
          <p>{lead}</p>
          <Button href="#get-involved" responsive>
            Get involved
          </Button>
        </div>
        <nav className="initiative-dial" aria-label="Explore the four areas">
          {quadrants.map(({ area, Icon, viewBox, shape, stripe, ticks }) => (
            <a
              key={area.id}
              href={`#${area.id}`}
              style={{ '--area-ink': area.color } as CSSProperties}
            >
              <svg viewBox={viewBox} aria-hidden="true">
                <path d={shape} fill="currentColor" fillOpacity=".18" stroke="currentColor" />
                <path d={stripe} fill="currentColor" />
                <path d={ticks} stroke="currentColor" strokeWidth="2" />
              </svg>
              <span>
                <Icon aria-hidden width={34} height={34} fill="currentColor" />
                {area.name}
              </span>
            </a>
          ))}
          <div className="initiative-compass" aria-hidden="true" />
        </nav>
      </div>
    </section>
  );
}

const chapters = initiativeAreas.map((area) => ({
  title: area.title,
  body: (
    <section id={area.id} className="initiative-story" aria-label={area.name} tabIndex={-1}>
      <p>{area.focus}</p>
      <p className="mt-5 text-muted-foreground">{area.idea}</p>
    </section>
  ),
  artwork: <InitiativeLandscape area={area} />,
}));

export default function InitiativeContent() {
  return (
    <>
      <InitiativeMap />
      <PageSection id="explore" className="bg-content-area">
        <SectionHeading
          title="What could change in your neighbourhood?"
          description="These examples show how a project could start. Each one begins with a need that people can name, a task they can share and a result they can check."
          className="mb-12 md:mb-20"
        />
        <ScrollChapters chapters={chapters} />
      </PageSection>
      <PageSection
        id="get-involved"
        tone="surface"
        innerClassName="grid gap-10 lg:grid-cols-[2fr_3fr]"
      >
        <h2 className="oxy-title self-start">Get involved</h2>
        <div className="divide-y divide-border">
          {participation.map(({ title, body, href }) => {
            const label = (
              <>
                {title}
                <RiArrowRightUpLine aria-hidden width={24} height={24} fill="currentColor" />
              </>
            );
            return (
              <div key={title} className="oxy-reveal py-7 first:pt-0">
                <h3 className="text-heading-responsive-sm">
                  {href.startsWith('/') ? (
                    <Link to={href}>{label}</Link>
                  ) : (
                    <a href={href}>{label}</a>
                  )}
                </h3>
                <p className="mt-2 max-w-[46ch] text-lg leading-relaxed text-muted-foreground">
                  {body}
                </p>
              </div>
            );
          })}
        </div>
      </PageSection>
      <PageSection innerClassName="flex flex-wrap gap-8 items-center justify-between">
        <SectionHeading
          title="How does it all connect?"
          description="Horizon maps the connections between food, health, education and the rest of daily life."
        />
        <Button href="/horizon/" responsive>
          Explore Horizon
        </Button>
      </PageSection>
    </>
  );
}
