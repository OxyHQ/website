import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import * as Skeleton from '@oxy.so/bloom/skeleton';
import { useJob } from '../../api/hooks';
import { errorStatus } from '../../api/client';
import { useLocaleContext, useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';
import { useCopyToClipboard } from '../../lib/useCopyToClipboard';
import {
  DEFAULT_CAREER_TEAM,
  careerEmploymentLabel,
  careerJobMarkdown,
  careerJobPath,
  careerLocationLabel,
  careerSalaryLabel,
  careerSeoDescription,
  careerSourceHost,
  careerTeam,
} from '../../lib/careers';
import SEO from '../SEO';
import PageSection from '../layout/PageSection';
import SectionHeading from '../layout/SectionHeading';
import Button from '../ui/Button';

function ListingHeading({ children }: { children?: ReactNode }) {
  return <h2 className="text-heading-responsive-sm text-foreground not-first:mt-10">{children}</h2>;
}

function JobDescription({ markdown }: { markdown: string }) {
  return (
    <div className="space-y-5 text-pretty text-muted-foreground">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // The page title owns the h1. The feed also supplies ### section headings.
          h1: ListingHeading,
          h2: ListingHeading,
          h3: ListingHeading,
          h4: ({ children }) => <h3 className="font-medium text-foreground">{children}</h3>,
          h5: ({ children }) => <h4 className="font-medium text-foreground">{children}</h4>,
          h6: ({ children }) => <h5 className="font-medium text-foreground">{children}</h5>,
          ul: ({ children }) => <ul className="list-disc space-y-2 ps-6">{children}</ul>,
          ol: ({ children, start }) => (
            <ol start={start} className="list-decimal space-y-2 ps-6">
              {children}
            </ol>
          ),
          strong: ({ children }) => (
            <strong className="font-medium text-foreground">{children}</strong>
          ),
          a: ({ href, children }) => (
            <a
              className="text-primary-text underline underline-offset-4"
              href={href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {children}
            </a>
          ),
          pre: ({ children }) => (
            <pre className="overflow-x-auto rounded-2xl bg-surface p-5">{children}</pre>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table className="w-full text-start [&_td]:p-2 [&_th]:p-2">{children}</table>
            </div>
          ),
        }}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}

function ApplyActions({ href }: { href: string }) {
  const { t } = useTranslation();
  const { copied, copy } = useCopyToClipboard();

  return (
    <div className="flex flex-wrap gap-3">
      <Button href={href} target="_blank" rel="noopener noreferrer" responsive>
        Apply now
      </Button>
      <Button
        type="button"
        variant="ghost"
        responsive
        onClick={() => void copy(window.location.href, t('common.linkCopied'))}
      >
        {copied ? t('common.linkCopied') : 'Copy link'}
      </Button>
    </div>
  );
}

function BackToRoles() {
  return (
    <Link to="/company/careers#open-positions" className="oxy-link">
      View all open roles
    </Link>
  );
}

export default function CareerDetailContent() {
  const { id = '' } = useParams<{ id: string }>();
  const { locale } = useLocaleContext();
  const { data: job, isPending, error, refetch } = useJob(id);

  if (isPending) {
    return (
      <PageSection>
        <div role="status" className="max-w-2xl space-y-6">
          <span className="sr-only">Loading role…</span>
          <Skeleton.Box width="32%" height={24} />
          <Skeleton.Box width="100%" height={48} />
          <Skeleton.Box width="60%" height={24} />
        </div>
      </PageSection>
    );
  }

  if (!job) {
    const unavailable = error !== null && errorStatus(error) !== 404;
    const title = unavailable ? 'We couldn’t load this role' : 'Position not found';
    const description = unavailable
      ? 'Please try again in a few minutes.'
      : 'This listing may have closed or moved.';
    return (
      <PageSection>
        <SEO
          title={title}
          description={description}
          canonicalPath={careerJobPath({ id })}
          noIndex
        />
        <h1 className="oxy-title">{title}</h1>
        <p className="oxy-copy mt-(--oxy-heading-gap) text-muted-foreground">{description}</p>
        <div className="oxy-actions">
          {unavailable && (
            <Button type="button" onClick={() => void refetch()} responsive>
              Try again
            </Button>
          )}
          <BackToRoles />
        </div>
      </PageSection>
    );
  }

  const team = careerTeam(job);
  const facts = [
    ['Team', team === DEFAULT_CAREER_TEAM ? undefined : team],
    ['Location', careerLocationLabel(job)],
    ['Employment', careerEmploymentLabel(job)],
    ['Compensation', careerSalaryLabel(job.salary, locale)],
  ].filter(([, value]) => value);
  const applyHref = job.applyUrl || job.canonicalUrl;
  const markdown = careerJobMarkdown(job);

  return (
    <>
      <SEO
        title={`${job.title}, ${team}`}
        description={careerSeoDescription(job)}
        canonicalPath={careerJobPath(job)}
        canonicalUrl={job.canonicalUrl}
        publishedTime={job.publishedAt}
      />
      <PageSection tone="surface" spacing="sm">
        <BackToRoles />
        <h1 className="oxy-title my-8 max-w-5xl [overflow-wrap:anywhere]">{job.title}</h1>
        {(markdown || job.skills.length > 0) && <ApplyActions href={applyHref} />}
      </PageSection>
      <PageSection
        spacing="sm"
        innerClassName="grid items-start gap-12 [overflow-wrap:anywhere] lg:grid-cols-3 lg:gap-x-(--layout-column-gap)"
      >
        {facts.length > 0 && (
          <dl className="grid gap-6 text-base sm:grid-cols-2 md:text-lg lg:grid-cols-1">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="mt-1 font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="min-w-0 max-w-prose space-y-12 text-base leading-relaxed md:text-lg lg:col-span-2">
          {markdown && <JobDescription markdown={markdown} />}
          {job.skills.length > 0 && (
            <div>
              <ListingHeading>Skills</ListingHeading>
              <ul className="mt-5 flex flex-wrap gap-2">
                {job.skills.map((skill) => (
                  <li key={skill} className="rounded-2xl bg-surface px-4 py-2">
                    {skill}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="oxy-reveal space-y-6">
            <SectionHeading
              title="How to apply"
              size="md"
              description={`Continue to ${careerSourceHost({ canonicalUrl: applyHref })} to submit your application.`}
            />
            <ApplyActions href={applyHref} />
          </div>
        </div>
      </PageSection>
    </>
  );
}
