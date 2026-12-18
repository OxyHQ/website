import { useState } from 'react';
import { RiArrowLeftLine } from '@oxy.so/bloom/icons/RiArrowLeftLine';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useTranslation } from '../../lib/i18n';
import OptionSelect from '../ui/OptionSelect';

// Early dates come from the founder interview. For subsequent releases the
// date records the public repository opening, not a general availability date.
const milestones = [
  [
    '2011',
    'DumDarac begins',
    'At twelve, Nate Isern Álvarez started writing a social network in PHP. He called it DumDarac.',
  ],
  [
    '2012–2013',
    'The first thousand people',
    'DumDarac became Kaana. An early version reached about a thousand people and quickly outgrew its servers. After losing the Kaana domain, Nate chose Oxy, a name drawn from oxygen.',
  ],
  [
    '2014',
    'Sharing the code',
    'Nate opened a GitHub account and began publishing code for others to read.',
  ],
  [
    '2016–2020',
    'Rebuilding the foundations',
    'Difficult migrations and repeated server failures meant rebuilding much of the infrastructure behind Oxy.',
  ],
  [
    'January 2021',
    'Oxy Foundation on GitHub',
    'A shared GitHub organisation gave contributors a place to inspect, fork and discuss the work.',
  ],
  [
    'March 2022',
    'The FairCoin organisation',
    'FairCoin gained its own organisation to explore how a community could run a currency.',
  ],
  [
    'June 2023',
    'FairCoin publishes its code',
    'The public repository opened the project to independent inspection.',
  ],
  [
    'April 2024',
    'A backend for oxy.so',
    'The website began running on infrastructure built by the project.',
  ],
  [
    'December 2024',
    'Mention opens',
    'Mention brought social networking back to the centre of Oxy. It used the shared identity and supported federation from the outset.',
  ],
  [
    'February 2025',
    'Two-factor sign-in',
    'Oxy released its authenticator so people could use two-factor sign-in directly within the platform.',
  ],
  [
    'March 2025',
    'Homiio and FAIRNode',
    'Homiio brought the project into housing. FAIRNode opened the same month.',
  ],
  [
    'April 2025',
    'One identity across apps',
    'A shared developer kit let apps use a common account and session, with the device at the centre of sign-in.',
  ],
  [
    'May 2025',
    'Company registration',
    'Oxy registered as a company so the organisation could hold contracts, servers and accounts.',
  ],
  [
    'August 2025',
    'An explorer for FairCoin',
    'A public explorer and an RPC API gave people a direct way to inspect the network.',
  ],
  ['November 2025', 'Private conversations in Allo', 'Allo brought encrypted messaging to Oxy.'],
  [
    'December 2025',
    'Syra opens for artists',
    'Syra gave artists a way to publish music from accounts they control.',
  ],
  [
    'January 2026',
    'Alia and Codea',
    'The AI platform and coding studio, including the Codea extension, adopted the same identity as the other Oxy apps.',
  ],
  [
    'February 2026',
    'The OxyOS desktop',
    'OxyOS published its desktop distribution with a shell, themes, menus and packages.',
  ],
  [
    'March 2026',
    'A shared design system',
    'Bloom brought a common theme engine to the web and native apps. TNP opened for names and DNS.',
  ],
  [
    'April 2026',
    'Astro on desktop',
    'Astro joined Clarity as a reference for building Oxy apps. FairCoin expanded its node, wallet, core and bridge.',
  ],
  [
    'May 2026',
    'The Founding Charter',
    'The charter recorded Oxy’s commitments to keep advertising, personal data sales and investor control of the mission out of its business.',
  ],
  [
    'June 2026',
    'Payments and commerce',
    'Peable and its SDK, Mercaria and Moovo arrived alongside tooling to automate deployments.',
  ],
  [
    'July 2026',
    'CrowdSource opens',
    'CrowdSource gave the community a way to help decide which projects to fund and build.',
  ],
] as const;

const dates = milestones.map(([label], index) => ({ label, value: String(index) }));
const yearOf = (date: string) => date.split(' ').at(-1)?.slice(0, 4);
const years = dates.filter(
  ({ label }, index) => !index || yearOf(label) !== yearOf(dates[index - 1].label),
);

export default function CompanyHistory() {
  const [index, setIndex] = useState(0);
  const { t } = useTranslation();
  const current = milestones[index][0];
  return (
    <section
      className="company-history bg-surface"
      id="history"
      aria-labelledby="company-history-title"
    >
      <div className="container">
        <h2 id="company-history-title" className="text-heading-responsive-lg">
          Our history
        </h2>
        <div role="group" aria-label="Jump to a year" className="company-years">
          {years.map(({ label, value }) => (
            <button
              type="button"
              key={value}
              aria-current={yearOf(label) === yearOf(current) ? 'date' : undefined}
              onClick={() => setIndex(Number(value))}
            >
              {yearOf(label)}
            </button>
          ))}
        </div>
        <div className="company-chapter">
          <div className="flex flex-wrap items-center gap-3">
            <OptionSelect
              label="Select a milestone"
              className="w-48 max-w-full"
              size="lg"
              value={String(index)}
              options={dates}
              onValueChange={(value) => setIndex(Number(value))}
            />
            <div className="flex gap-2">
              <button
                type="button"
                className="company-step"
                aria-label={t('common.previous')}
                disabled={index === 0}
                onClick={() => setIndex(index - 1)}
              >
                <RiArrowLeftLine width={22} height={22} fill="currentColor" aria-hidden />
              </button>
              <button
                type="button"
                className="company-step"
                aria-label={t('common.next')}
                disabled={index === milestones.length - 1}
                onClick={() => setIndex(index + 1)}
              >
                <RiArrowRightLine width={22} height={22} fill="currentColor" aria-hidden />
              </button>
            </div>
          </div>
          {/* Let the longest entry reserve the space, even at large text sizes. */}
          <div className="company-events" aria-live="polite" aria-atomic="true">
            {milestones.map(([label, title, body], i) => (
              <article key={label} aria-hidden={i !== index}>
                <h3 className="text-subtitle font-medium tracking-tight text-balance">
                  <span className="sr-only">{label}. </span>
                  {title}
                </h3>
                <p className="mt-(--oxy-heading-gap) text-pretty text-intro text-muted-foreground">
                  {body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
