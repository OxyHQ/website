import { LogoIcon } from '@oxy.so/services/ui/client';
import { RiArrowDownLine } from '@oxy.so/bloom/icons/RiArrowDownLine';
import { usePage } from '../../api/hooks';
import Button from '../ui/Button';
import PageSection from '../layout/PageSection';
import { markBrand } from '../../lib/trademark';

const PETALS = [
  { rotation: 0, color: 'var(--primary)' },
  { rotation: 90, color: 'var(--secondary)' },
  { rotation: 180, color: 'var(--chart-3)' },
  { rotation: 270, color: 'var(--tertiary)' },
];

const STRANDS = Array.from(
  { length: 12 },
  (_, index) => `rotate(${index * 3}) translate(0 ${index * 5})`,
);

/** Each of the four programs has a strand in the shared mark. */
function PartnerMark() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto grid w-full max-w-[min(75vw,31rem)] place-items-center"
    >
      <svg viewBox="-254 -254 508 508" className="partner-mark w-full" fill="none" aria-hidden>
        {PETALS.map(({ rotation, color }) => (
          <g key={color} transform={`rotate(${rotation})`} stroke={color} strokeWidth={3}>
            {STRANDS.map((transform) => (
              <path
                key={transform}
                transform={transform}
                d="M 0 -34 C -60 -62 -109 -113 -109 -163 C -109 -271 92 -264 92 -148 C 92 -96 44 -61 0 -34 Z"
              />
            ))}
          </g>
        ))}
      </svg>
      <div className="absolute grid aspect-square w-[31%] place-items-center rounded-full bg-card [&_svg]:!h-auto [&_svg]:!w-[65%]">
        <LogoIcon height={42} color="var(--primary)" letterColor="var(--primary-foreground)" />
      </div>
    </div>
  );
}

export default function PartnersHeroSection() {
  const { data: pageData } = usePage('partners');
  const hero = pageData?.sections?.find(({ type }) => type === 'hero');
  const [heading, subheading] = markBrand(
    'Oxy',
    hero?.heading || 'Partner with Oxy.',
    hero?.subheading ||
      'Bring Oxy into a classroom, host a community workshop or build an integration for your app.',
  );

  return (
    <PageSection
      className="bg-card text-card-foreground"
      innerClassName="grid items-center gap-12 lg:grid-cols-2 lg:gap-20"
    >
      <header className="max-lg:mx-auto max-lg:text-center">
        <p className="oxy-eyebrow mb-6 text-primary-text">{hero?.content || 'Partner programs'}</p>
        <h1 className="font-display text-hero tracking-[-0.045em] text-balance">{heading}</h1>
        <p className="mt-6 max-w-lg text-pretty text-lg leading-relaxed text-muted-foreground max-lg:mx-auto md:text-xl">
          {subheading}
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 max-lg:justify-center">
          <Button responsive href="#programs" className="shadow-sm">
            Explore programs{' '}
            <RiArrowDownLine width={17} height={17} fill="currentColor" aria-hidden />
          </Button>
          <a className="oxy-link" href="#become-a-partner">
            Get in touch
          </a>
        </div>
      </header>
      <PartnerMark />
    </PageSection>
  );
}
