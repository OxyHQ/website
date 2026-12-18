import { useRef, useState } from 'react';
import { RiSearchLine } from '@oxy.so/bloom/icons/RiSearchLine';
import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { RiArrowDownLine } from '@oxy.so/bloom/icons/RiArrowDownLine';
import { DEFAULT_CAREER_TEAM, filterCareerJobs, type JobListing } from '../../lib/careers';
import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';
import OptionSelect from '../ui/OptionSelect';

const previewSize = 6;
const teamName = (team: string) => (team === DEFAULT_CAREER_TEAM ? 'Other roles' : team);
const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean))).sort();

function JobFilter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (next: string) => void;
}) {
  if (options.length < 2) return null;
  return (
    <OptionSelect
      className="job-filter"
      size="lg"
      label={label}
      value={value}
      onValueChange={onChange}
      options={[
        { value: '', label },
        ...options.map((option) => ({ value: option, label: teamName(option) })),
      ]}
    />
  );
}

export default function JobBoard({ jobs }: { jobs: JobListing[] }) {
  const { t } = useTranslation();
  const [team, setTeam] = useState('');
  const [location, setLocation] = useState('');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const teams = unique(jobs.map((job) => job.team));
  const locations = unique(jobs.map((job) => job.location));
  const activeTeam = teams.length > 1 && teams.includes(team) ? team : '';
  const activeLocation = locations.length > 1 && locations.includes(location) ? location : '';
  const matches = filterCareerJobs(jobs, query, activeTeam, activeLocation);
  const filtered = Boolean(activeTeam || activeLocation || query.trim());
  const visible = filtered || expanded ? matches : matches.slice(0, previewSize);
  const count = matches.length;

  return (
    <>
      <div className="jobs-toolbar">
        <h2 id="roles-title" className="text-heading-responsive-lg">
          {t('company.openRolesHeading')}{' '}
          <span className="jobs-count" aria-hidden>
            ({count})
          </span>
        </h2>
        <div role="search" aria-labelledby="roles-title" className="jobs-tools">
          <label className="jobs-search">
            <RiSearchLine width={19} height={19} aria-hidden fill="currentColor" />
            <input
              ref={search}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              aria-label={t('common.search')}
              placeholder={t('common.search')}
            />
          </label>
          <JobFilter label="All teams" value={activeTeam} options={teams} onChange={setTeam} />
          <JobFilter
            label="All locations"
            value={activeLocation}
            options={locations}
            onChange={setLocation}
          />
        </div>
      </div>
      <p role="status" className={count ? 'sr-only' : 'py-6 text-lg'}>
        {count
          ? `${count} ${count === 1 ? 'role' : 'roles'}`
          : 'No open roles match these filters.'}
      </p>
      <ul className="jobs-results" ref={list}>
        {visible.map((job) => (
          <li key={job.href}>
            <Link to={job.href}>
              <span className="job-name">
                {job.title}
                {teams.length > 1 && (
                  <span className="block text-sm text-muted-foreground">{teamName(job.team)}</span>
                )}
              </span>
              <span className="job-metadata">
                <span className="job-location">{job.location}</span>
                <span className="job-type">{job.employment}</span>
              </span>
              <span className="job-arrow">
                <RiArrowRightUpLine width={21} height={21} fill="currentColor" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {filtered ? (
        <button
          className="jobs-more"
          type="button"
          onClick={() => {
            setTeam('');
            setLocation('');
            setQuery('');
            search.current?.focus();
          }}
        >
          Clear filters
        </button>
      ) : (
        visible.length < count && (
          <button
            className="jobs-more"
            type="button"
            onClick={() => {
              setExpanded(true);
              requestAnimationFrame(() =>
                list.current?.querySelectorAll('a')[previewSize]?.focus(),
              );
            }}
          >
            {t('common.viewAll')} ({count}){' '}
            <RiArrowDownLine aria-hidden width={18} height={18} fill="currentColor" />
          </button>
        )
      )}
    </>
  );
}
