import {
  useId,
  useMemo,
  useState,
  type AriaAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { RiArrowDownSLine } from '@oxy.so/bloom/icons/RiArrowDownSLine';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectTrigger,
} from '@oxy.so/bloom/select';
import { Link } from '../../lib/navigation';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { DEFAULT_CAREER_TEAM } from '../../lib/careers';

export interface JobListing {
  title: string;
  team: string;
  location: string;
  employment?: string;
  href: string;
}

interface JobBoardProps {
  jobs: JobListing[];
}

const ALL = 'all';

/**
 * What `SelectTrigger asChild` hands its child: Bloom's trigger contract, in
 * React Native's spelling (`onPress`, `accessibilityLabel`, `nativeID`).
 */
interface CellTriggerProps {
  children: ReactNode;
  valueId: string;
  onPress?: (event: MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  nativeID?: string;
  'aria-expanded'?: boolean;
  'aria-haspopup'?: AriaAttributes['aria-haspopup'];
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
}

// Bloom locates this trigger by its aria-haspopup to restore focus. Announce
// the selected value as a description without losing the label of the filter.
function CellTrigger({
  children,
  valueId,
  onPress,
  disabled,
  accessibilityLabel,
  nativeID,
  'aria-expanded': expanded,
  'aria-haspopup': hasPopup,
  'aria-invalid': invalid,
  'aria-describedby': describedBy,
}: CellTriggerProps) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      aria-haspopup={hasPopup}
      aria-invalid={invalid}
      id={nativeID}
      disabled={disabled}
      aria-label={accessibilityLabel}
      aria-describedby={[valueId, describedBy].filter(Boolean).join(' ')}
      onClick={onPress}
      className="group relative flex min-h-12 w-full cursor-pointer items-center rounded-2xl bg-background py-3 pe-12 ps-5 text-start hover:text-primary-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      {children}
    </button>
  );
}

function Filter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  const valueId = useId();
  const items = useMemo(
    () => [
      { value: ALL, label: `${label} (${options.length})` },
      ...options.map((option) => ({
        value: option,
        label: option === DEFAULT_CAREER_TEAM ? 'Other roles' : option,
      })),
    ],
    [label, options],
  );
  const display = items.find((item) => item.value === value)?.label ?? items[0].label;

  return (
    <div className="flex min-w-0 sm:w-64">
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger asChild label={label} style={{ flexGrow: 1, flexBasis: 0, minWidth: 0 }}>
          <CellTrigger valueId={valueId}>
            <span id={valueId} className="truncate">
              {display}
            </span>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute end-5 flex transition-transform duration-150 group-aria-expanded:rotate-180 motion-reduce:transition-none"
            >
              <RiArrowDownSLine size="lg" fill="currentColor" />
            </span>
          </CellTrigger>
        </SelectTrigger>
        <SelectContent
          label={label}
          items={items}
          renderItem={(item) => (
            <SelectItem value={item.value} label={item.label}>
              <SelectItemText>{item.label}</SelectItemText>
              <SelectItemIndicator />
            </SelectItem>
          )}
        />
      </Select>
    </div>
  );
}

function JobRow({ job }: { job: JobListing }) {
  const details = [job.location, job.employment].filter(Boolean).join(' · ');
  return (
    <li>
      <Link
        to={job.href}
        className="group flex min-h-16 items-center justify-between gap-5 rounded-2xl bg-background p-5 hover:text-primary-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring md:p-7"
      >
        <span className="min-w-0 [overflow-wrap:anywhere]">
          <span className="block text-lg font-medium leading-snug md:text-xl">{job.title}</span>
          {details && <span className="mt-1.5 block text-muted-foreground">{details}</span>}
        </span>
        <span className="shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-1 rtl:rotate-180">
          <RiArrowRightLine width={24} height={24} fill="currentColor" aria-hidden />
        </span>
      </Link>
    </li>
  );
}

export default function JobBoard({ jobs }: JobBoardProps) {
  const [team, setTeam] = useState(ALL);
  const [location, setLocation] = useState(ALL);
  const teams = useMemo(() => Array.from(new Set(jobs.map((job) => job.team))).sort(), [jobs]);
  const locations = useMemo(
    () => Array.from(new Set(jobs.map((job) => job.location).filter(Boolean))).sort(),
    [jobs],
  );

  // A refreshed list may no longer contain the selected team or location.
  const activeTeam = teams.length > 1 && teams.includes(team) ? team : ALL;
  const activeLocation = locations.length > 1 && locations.includes(location) ? location : ALL;
  const filtered = activeTeam !== ALL || activeLocation !== ALL;
  const grouped = useMemo(() => {
    const byTeam = new Map<string, JobListing[]>();
    for (const job of jobs) {
      if (activeTeam !== ALL && job.team !== activeTeam) continue;
      if (activeLocation !== ALL && job.location !== activeLocation) continue;
      const bucket = byTeam.get(job.team);
      if (bucket) bucket.push(job);
      else byTeam.set(job.team, [job]);
    }
    return Array.from(byTeam.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [jobs, activeTeam, activeLocation]);
  const count = grouped.reduce((total, [, roles]) => total + roles.length, 0);

  return (
    <div className="space-y-10">
      {(teams.length > 1 || locations.length > 1) && (
        <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center">
          {teams.length > 1 && (
            <Filter label="All teams" value={activeTeam} options={teams} onChange={setTeam} />
          )}
          {locations.length > 1 && (
            <Filter
              label="All locations"
              value={activeLocation}
              options={locations}
              onChange={setLocation}
            />
          )}
          {filtered && (
            <button
              type="button"
              className="oxy-link"
              onClick={() => {
                setLocation(ALL);
                setTeam(ALL);
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}
      <p role="status" className={count ? 'sr-only' : 'text-lg'}>
        {count
          ? `${count} ${count === 1 ? 'role' : 'roles'}`
          : 'No open roles match these filters.'}
      </p>
      {grouped.map(([teamName, teamJobs]) => (
        <div key={teamName} className="grid items-start gap-5 lg:grid-cols-3 lg:gap-12">
          {(teamName !== DEFAULT_CAREER_TEAM || teams.length > 1) && (
            <h3 className="text-heading-responsive-sm [overflow-wrap:anywhere] lg:pt-5">
              {teamName === DEFAULT_CAREER_TEAM ? 'Other roles' : teamName}
            </h3>
          )}
          <ul
            className={
              teamName === DEFAULT_CAREER_TEAM && teams.length === 1
                ? 'space-y-3 lg:col-span-3'
                : 'space-y-3 lg:col-span-2'
            }
          >
            {teamJobs.map((job) => (
              <JobRow key={job.href} job={job} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
