import { useSceneAnchor } from '../../hooks/useSceneAnchor';
import { ContourCover, type ContourShape } from '../brand/ContourArt';
import './HomiioFeatureCards.css';

const features = [
  {
    title: 'Know your rights',
    description:
      'Ask Sindi about your rights as a tenant or get help drafting a letter to your landlord.',
    shape: 'spark',
    theme: 'sindi-sky',
  },
  {
    title: 'Search the map',
    description:
      'Explore homes by area and narrow the results by rent and the details that matter to you.',
    shape: 'ripple',
    theme: 'sindi-apricot',
  },
  {
    title: 'Sign in with Oxy',
    description:
      'Use your Oxy account to keep the same identity when you move between Homiio and other Oxy apps.',
    shape: 'shield',
    theme: 'sindi-mint',
  },
] as const satisfies readonly {
  title: string;
  description: string;
  shape: ContourShape;
  theme: string;
}[];

export default function HomiioFeatureCards() {
  const section = useSceneAnchor<HTMLElement>();
  return (
    <section
      ref={section}
      aria-labelledby="homiio-sindi"
      className="mx-auto max-w-sm text-foreground md:max-w-none"
    >
      <h2
        id="homiio-sindi"
        className="mb-9 scroll-mt-28 text-center font-display text-[clamp(2rem,5vw,4.5rem)] font-semibold uppercase leading-tight tracking-tight"
      >
        Meet Sindi
      </h2>
      <div className="grid gap-x-6 gap-y-10 md:grid-cols-3">
        {features.map(({ title, description, shape, theme }) => (
          <article key={title} className="oxy-contour-card">
            <ContourCover shape={shape} theme={theme} />
            <h3 className="mt-5 text-xl font-medium leading-tight tracking-tight lg:text-2xl">
              {title}
            </h3>
            <p className="mt-2 max-w-[38ch] text-pretty text-base leading-relaxed text-muted-foreground">
              {description}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
