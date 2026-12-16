import { useState } from 'react';
import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { RiRefreshLine } from '@oxy.so/bloom/icons/RiRefreshLine';
import { Link } from '../lib/navigation';
import PageShell from '../components/layout/PageShell';
import PageSection from '../components/layout/PageSection';
import Button from '../components/ui/Button';
import {
  useServiceStatus,
  useServiceUptime,
  useIncidentHistory,
  type ServiceStatusEntry,
  type ServiceStatusValue,
  type UptimeDay,
} from '../api/hooks';
import { STATUS_DOT, STATUS_LABEL } from '../lib/statusTheme';
import UptimeBar from '../components/status/UptimeBar';
import IncidentCard from '../components/status/IncidentCard';
import '../styles/status.css';

// The API also factors in open incidents. Counting green probes alone can
// conceal an unresolved incident, even when every endpoint is reachable.
const HEADLINE: Record<ServiceStatusValue, string> = {
  operational: 'All systems operational',
  degraded: 'Some services are affected',
  down: 'Service disruption',
  unknown: 'Some checks are unavailable',
};

function Dot({ value }: { value: ServiceStatusValue }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-2.5 shrink-0 rounded-full ${STATUS_DOT[value]}`}
    />
  );
}

function ServiceRow({ service, days }: { service: ServiceStatusEntry; days?: UptimeDay[] }) {
  const [failedLogo, setFailedLogo] = useState<string | null>(null);
  const logo = service.logoUrl && service.logoUrl !== failedLogo ? service.logoUrl : null;
  const target = service.landingUrl || service.url;
  return (
    <li>
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
        <div className="flex min-w-0 items-center gap-3">
          {logo ? (
            <img
              src={logo}
              alt=""
              loading="lazy"
              decoding="async"
              onError={() => setFailedLogo(logo)}
              className="size-9 shrink-0 rounded-xl object-contain"
            />
          ) : (
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface text-sm font-medium"
            >
              {service.mark || service.name.slice(0, 1)}
            </span>
          )}
          <h3 className="text-lg font-medium leading-snug">
            {target ? (
              <Link to={target} className="status-link underline decoration-border">
                {service.name}
              </Link>
            ) : (
              service.name
            )}
          </h3>
          {service.url && service.url !== target && (
            <Link
              to={service.url}
              className="status-link min-w-11 justify-center"
              title={`Open ${service.name}`}
              aria-label={`Open ${service.name}`}
            >
              <RiArrowRightUpLine width={17} height={17} fill="currentColor" aria-hidden />
            </Link>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {service.latencyMs != null && (
            <span className="text-sm tabular-nums text-muted-foreground">
              <span className="sr-only">Response time </span>
              {service.latencyMs < 1 ? '<1' : service.latencyMs} ms
              {service.httpStatus != null && <span> · HTTP {service.httpStatus}</span>}
            </span>
          )}
          <span className="flex items-center gap-2 text-sm font-medium">
            <Dot value={service.status} />
            {STATUS_LABEL[service.status]}
          </span>
        </div>
      </div>
      {days?.length ? <UptimeBar days={days} name={service.name} /> : null}
    </li>
  );
}

function ServiceGroups({
  services,
  uptimeById,
}: {
  services: ServiceStatusEntry[];
  uptimeById: Map<string, UptimeDay[]>;
}) {
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const grouped = new Map<string, ServiceStatusEntry[]>();
  for (const service of services) {
    if (search && !`${service.name} ${service.section}`.toLowerCase().includes(search)) continue;
    const list = grouped.get(service.section) ?? [];
    list.push(service);
    grouped.set(service.section, list);
  }

  return (
    <>
      <div className="status-columns">
        <h2 className="text-heading-responsive-md">Services</h2>
        <div className="flex flex-wrap items-center justify-between gap-5">
          <input
            type="search"
            placeholder="Find a service"
            aria-label="Find a service"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-h-11 w-full max-w-xs rounded-xl bg-surface px-4 text-base text-foreground placeholder:text-muted-foreground"
          />
          {uptimeById.size > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
              {(['operational', 'degraded', 'down', 'unknown'] as const).map((status) => (
                <span key={status} className="inline-flex items-center gap-1.5">
                  <Dot value={status} />
                  {status === 'unknown' ? 'No data' : STATUS_LABEL[status]}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {grouped.size === 0 && (
        <div className="mt-10 flex flex-wrap items-center gap-4">
          <p role="status">No services match your search.</p>
          <Button type="button" variant="ghost" onClick={() => setQuery('')}>
            Clear search
          </Button>
        </div>
      )}
      {[...grouped].map(([section, entries]) => (
        <section key={section} className="status-columns mt-12 md:mt-16">
          <h2 className="status-category text-heading-responsive-sm">{section}</h2>
          <ul className="grid min-w-0 gap-8">
            {entries.map((service) => (
              <ServiceRow key={service.id} service={service} days={uptimeById.get(service.id)} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

export default function StatusPage() {
  const status = useServiceStatus();
  const uptime = useServiceUptime();
  const history = useIncidentHistory(1);
  const services = status.data?.services ?? [];
  const byId = new Map((uptime.data?.services ?? []).map((entry) => [entry.productId, entry.days]));
  const refreshing = status.isFetching || uptime.isFetching || history.isFetching;
  const overall =
    status.isError || (!services.length && status.data?.overall === 'operational')
      ? 'unknown'
      : (status.data?.overall ?? 'unknown');
  const counts = (['operational', 'degraded', 'down', 'unknown'] as const).map((value) => ({
    value,
    count: services.filter((service) => service.status === value).length,
  }));
  const headline = status.isLoading
    ? 'Checking service status…'
    : !status.data || status.isError
      ? 'Live status unavailable'
      : HEADLINE[overall];

  function refresh() {
    void status.refetch();
    void uptime.refetch();
    void history.refetch();
  }

  return (
    <PageShell
      seo={{
        title: 'Status',
        description:
          'Check Oxy service availability, explore daily uptime and follow incident updates.',
        canonicalPath: '/status',
      }}
      mainClassName="status-page flex-1 text-foreground"
      hideFooterDivider
    >
      <PageSection spacing="sm" className="bg-surface">
        <div className="flex flex-wrap items-end justify-between gap-8">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium">
              <Dot value={overall} />
              Oxy status
            </p>
            <h1 aria-live="polite" className="oxy-title mt-5">
              {headline}
            </h1>
            {status.isError && (
              <p className="mt-4">
                {status.data
                  ? 'The latest check failed. Showing the last available snapshot.'
                  : 'We couldn’t load the latest checks. Try again in a moment.'}
              </p>
            )}
            {status.data && (
              <p className="mt-4 text-sm text-muted-foreground">
                Last checked{' '}
                <time dateTime={status.data.generatedAt}>
                  {new Date(status.data.generatedAt).toLocaleString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                    second: '2-digit',
                    timeZoneName: 'short',
                  })}
                </time>
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Button
              type="button"
              variant="inverse"
              responsive
              onClick={refresh}
              disabled={refreshing}
            >
              <RiRefreshLine width={17} height={17} fill="currentColor" aria-hidden />
              {refreshing ? 'Updating…' : 'Refresh status'}
            </Button>
            <Link to="/status/history/1" className="status-link">
              Incident history
            </Link>
          </div>
        </div>
        {services.length > 0 && (
          <ul className="mt-8 flex flex-wrap gap-x-7 gap-y-3">
            {counts
              .filter(({ count }) => count > 0)
              .map(({ value, count }) => (
                <li key={value} className="inline-flex items-center gap-2 text-sm">
                  <Dot value={value} />
                  <span className="font-medium tabular-nums">{count}</span>
                  {STATUS_LABEL[value]}
                </li>
              ))}
          </ul>
        )}
      </PageSection>

      <PageSection spacing="sm">
        {status.isLoading && <p role="status">Loading services…</p>}
        {status.data && services.length === 0 && <p>No service checks are available.</p>}
        {uptime.isError && (
          <p className="mb-6 text-muted-foreground">
            {uptime.data
              ? 'Daily uptime could not be refreshed. Showing the previous results.'
              : 'Daily uptime is unavailable.'}
          </p>
        )}
        {services.length > 0 && <ServiceGroups services={services} uptimeById={byId} />}
        {!status.data && uptime.data && uptime.data.services.length > 0 && (
          <div className="status-columns">
            <h2 className="text-heading-responsive-md">Daily uptime</h2>
            <ul className="grid min-w-0 gap-8">
              {uptime.data.services.map((service) => (
                <li key={service.productId}>
                  <h3 className="text-lg font-medium">{service.name}</h3>
                  <UptimeBar name={service.name} days={service.days} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </PageSection>

      <PageSection
        className="transparency-resources-theme bg-surface"
        spacing="sm"
        innerClassName="status-columns"
      >
        <div>
          <h2 className="text-heading-responsive-md">Recent incidents</h2>
          <Link className="status-link mt-2" to="/status/history/1">
            View incident history
          </Link>
        </div>
        <div className="grid min-w-0 gap-9">
          {history.isLoading && <p>Loading incident reports…</p>}
          {history.isError && (
            <p>
              {history.data
                ? 'Incident updates could not be refreshed. Showing the previous results.'
                : 'Incident reports are unavailable.'}
            </p>
          )}
          {history.data?.incidents.length === 0 && (
            <p>No incidents reported for {history.data.label}.</p>
          )}
          {history.data?.incidents.map((incident) => (
            <IncidentCard key={incident._id} incident={incident} />
          ))}
        </div>
      </PageSection>
    </PageShell>
  );
}
