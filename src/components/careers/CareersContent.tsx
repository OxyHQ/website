import { useMemo, useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useJobs } from '../../api/hooks';
import { APP_CARD_IMAGES } from '../../data/appCardImages';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import {
  careerEmploymentLabel,
  careerJobPath,
  careerLocationLabel,
  careerTeam,
} from '../../lib/careers';
import { Link } from '../../lib/navigation';
import PageSection from '../layout/PageSection';
import SectionHeading from '../layout/SectionHeading';
import FaqSection from '../sections/FaqSection';
import ScrollChapters from '../sections/ScrollChapters';
import JobBoard from '../slices/JobBoard';
import Button from '../ui/Button';

function CareersHero() {
  const image = useRef<HTMLDivElement>(null);
  const motionEnabled = useMediaQuery('(prefers-reduced-motion: no-preference)');
  const { scrollYProgress } = useScroll({ target: image, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['-5%', '5%']);

  return (
    <PageSection innerClassName="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <div>
        <h1 className="oxy-title">Careers at Oxy</h1>
        <p className="oxy-copy mt-6 text-pretty text-muted-foreground">
          Help build Commons, Mention and the tools behind them. Give people more control over their
          identity and what they see online.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
          <Button href="#open-positions" responsive>
            See open roles
          </Button>
          <Link to="/company/team" className="oxy-link">
            Meet the team
          </Link>
        </div>
      </div>
      <div
        ref={image}
        className="relative aspect-[16/9] overflow-hidden rounded-3xl lg:aspect-[4/3]"
      >
        <motion.img
          src="/images/nav-careers-card.webp"
          alt=""
          width={900}
          height={466}
          className="absolute -top-[7%] h-[114%] w-full object-cover"
          style={motionEnabled ? { y } : undefined}
        />
      </div>
    </PageSection>
  );
}

function OpenPositionsSection() {
  const { data: jobs, isPending, isError, refetch } = useJobs();
  const listings = useMemo(
    () =>
      (jobs ?? []).map((job) => ({
        title: job.title,
        team: careerTeam(job),
        location: careerLocationLabel(job) ?? '',
        employment: careerEmploymentLabel(job),
        href: careerJobPath(job),
      })),
    [jobs],
  );

  return (
    <PageSection
      id="open-positions"
      tone="surface"
      className="scroll-mt-[var(--site-header-occlusion-bottom)]"
    >
      <SectionHeading title="Open roles" className="mb-8" />
      {isPending ? (
        <p role="status" className="text-lg">
          Loading open roles…
        </p>
      ) : isError && !jobs ? (
        <div className="flex flex-wrap items-center gap-6">
          <p role="alert" className="text-lg">
            We couldn’t load the open roles.
          </p>
          <Button type="button" onClick={() => void refetch()} responsive>
            Try again
          </Button>
        </div>
      ) : listings.length === 0 ? (
        <div className="space-y-4">
          <p role="status" className="text-lg md:text-xl">
            There are no open roles right now.
          </p>
          <Link to="/initiative" className="oxy-link">
            See other ways to get involved
          </Link>
        </div>
      ) : (
        <JobBoard jobs={listings} />
      )}
    </PageSection>
  );
}

const chapters = [
  {
    title: 'Start with a question',
    body: 'How do you know a sign-in request is yours? In Commons, you can check which app and device sent the request before you approve it.',
    image: APP_CARD_IMAGES['/commons'],
    href: '/commons',
    label: 'Explore Commons',
  },
  {
    title: 'Fix the problem at its source',
    body: 'A menu should work just as well with a keyboard as it does with a mouse. Fixing it in Bloom, our design system, helps every team that uses the same menu.',
    image: '/images/nav-bloom-ui.webp',
    href: '/bloom',
    label: 'Explore Bloom',
  },
  {
    title: 'Make room for disagreement',
    body: 'What makes a feed worth reading? People on Mention have different answers. We invite the same debate on the team, especially when a decision changes what people see.',
    image: APP_CARD_IMAGES['/mention'],
    href: '/mention',
    label: 'Explore Mention',
  },
].map(({ title, body, href, label, image }) => ({
  title,
  body: (
    <>
      <p>{body}</p>
      <Link to={href} className="oxy-link mt-4">
        {label}
      </Link>
    </>
  ),
  artwork: (
    <img
      src={image}
      alt=""
      loading="lazy"
      className={
        href === '/commons'
          ? 'size-full bg-primary/10 object-contain object-bottom'
          : 'size-full bg-surface object-cover'
      }
    />
  ),
}));

const questions = [
  {
    question: 'How do I apply?',
    answer:
      'Choose an open role to read the full description. Select “Apply now” to open the application site and follow the instructions there.',
  },
  {
    question: 'Can I work remotely?',
    answer:
      'Location requirements depend on the role. Check the listing for the workplace type and any location restrictions before you apply.',
  },
  {
    question: 'How does Oxy support its team?',
    answer: (
      <>
        Our founding charter sets out our commitments to fair pay, rest and long-term stability.
        <br />
        <Link to="/transparency/charter" className="oxy-link mt-2">
          Read the founding charter
        </Link>
      </>
    ),
  },
  {
    question: 'Can I contribute without joining the team?',
    answer: (
      <>
        Yes. You can suggest a feature, report a bug or help improve an open source project.
        <div className="mt-2 flex flex-wrap gap-x-6">
          <Link to="/features" className="oxy-link">
            Suggest a feature
          </Link>
          <a href="https://github.com/OxyHQ" className="oxy-link">
            Find Oxy on GitHub
          </a>
        </div>
      </>
    ),
  },
];

export default function CareersContent() {
  return (
    <>
      <CareersHero />
      <OpenPositionsSection />
      <PageSection>
        <SectionHeading title="How we work" className="mb-12" />
        <ScrollChapters chapters={chapters} />
      </PageSection>
      <FaqSection
        title="Before you apply"
        items={questions}
        className="faq-theme bg-[color-mix(in_srgb,var(--primary)_8%,var(--background))]"
      />
    </>
  );
}
