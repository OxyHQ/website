import { useMemo, useState } from 'react';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useTranslation } from '../../lib/i18n';
import { useJobs } from '../../api/hooks';
import CareersHero from './CareersHero';
import './careers.css';
import {
  careerEmploymentLabel,
  careerJobPath,
  careerLocationLabel,
  careerTeam,
} from '../../lib/careers';
import { Link } from '../../lib/navigation';
import FaqSection, { FAQ_SURFACE } from '../sections/FaqSection';
import JobBoard from '../slices/JobBoard';

function OpenPositionsSection() {
  const { t } = useTranslation();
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
    <section id="open-positions" className="container jobs-section" aria-labelledby="roles-title">
      {listings.length === 0 && (
        <h2 id="roles-title" className="text-heading-responsive-lg mb-6">
          {t('company.openRolesHeading')}
        </h2>
      )}
      {isPending ? (
        <p role="status" className="text-lg">
          Loading open roles…
        </p>
      ) : isError && !jobs ? (
        <div className="flex flex-wrap items-center gap-6">
          <p role="alert" className="text-lg">
            We couldn’t load the open roles.
          </p>
          <button type="button" className="oxy-link" onClick={() => void refetch()}>
            Try again
          </button>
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
    </section>
  );
}

const examples = [
  {
    name: 'Commons',
    title: 'Can you trust a sign-in request?',
    body: 'An approval button alone tells you very little. In Commons, you can check the app and device that sent the request before you decide.',
    href: '/commons/',
    icon: '/images/apps/commons-app.png',
  },
  {
    name: 'Bloom',
    title: 'Can you use a menu without a mouse?',
    body: 'Try opening a menu, picking an item and going back with just a keyboard. A fix in Bloom, our design system, helps everyone who uses that menu across Oxy.',
    href: '/bloom/',
    icon: '/images/apps/bloom.png',
  },
  {
    name: 'Mention',
    title: 'Who decides what belongs in your feed?',
    body: 'Two people can follow the same accounts and want different things from them. In Mention, you can pin the feeds you want to come back to.',
    href: '/mention/',
    icon: '/images/apps/mention.png',
  },
];

function WorkingAtOxy() {
  const [example, setExample] = useState(examples[0]);
  const { t } = useTranslation();
  return (
    <section id="how-we-work" className="careers-work" aria-labelledby="work-title">
      <div className="container">
        <div>
          <h2 id="work-title" className="text-heading-responsive-lg">
            How we work
          </h2>
          <div role="group" aria-labelledby="work-title" className="careers-switch">
            {examples.map((item) => (
              <button
                key={item.name}
                type="button"
                aria-pressed={item === example}
                onClick={() => setExample(item)}
              >
                <img src={item.icon} width={26} height={26} alt="" loading="lazy" />
                {item.name}
              </button>
            ))}
          </div>
        </div>
        <div className="careers-examples" aria-live="polite" aria-atomic="true">
          {examples.map((item) => (
            <article key={item.name} aria-hidden={item !== example}>
              <h3 className="text-subtitle text-balance font-medium tracking-tight">
                {item.title}
              </h3>
              <p className="text-body-lg text-pretty">{item.body}</p>
              <Link to={item.href} className="careers-link">
                {t('common.explore')} {item.name}
                <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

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
        <div className="mt-2 flex flex-wrap gap-x-6">
          <Link to="/transparency/charter/" className="oxy-link">
            Read the founding charter
          </Link>
          <Link to="/company/team/" className="oxy-link">
            Meet the team
          </Link>
        </div>
      </>
    ),
  },
  {
    question: 'Can I contribute without joining the team?',
    answer: (
      <>
        Yes. You can suggest a feature, report a bug or contribute to a project on GitHub.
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
      <WorkingAtOxy />
      <FaqSection
        title="Before you apply"
        items={questions}
        className={`faq-theme ${FAQ_SURFACE}`}
      />
    </>
  );
}
