import type { IncidentHistoryEntry, IncidentUpdateStatus } from '../../api/hooks';

const UPDATE_TONE: Record<IncidentUpdateStatus, string> = {
  investigating: 'text-warning-text',
  identified: 'text-warning-text',
  monitoring: 'text-warning-text',
  resolved: 'text-success-text',
};

function IncidentTime({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} className="text-sm text-muted-foreground">
      {new Date(iso).toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZoneName: 'short',
      })}
    </time>
  );
}

export default function IncidentCard({ incident }: { incident: IncidentHistoryEntry }) {
  return (
    <article className="min-w-0">
      <header className="mb-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className={`font-medium capitalize ${UPDATE_TONE[incident.status]}`}>
            {incident.status}
          </span>
          <span className="text-sm capitalize text-muted-foreground">{incident.severity}</span>
          <IncidentTime iso={incident.startedAt} />
        </div>
        <h3 className="mt-2 text-heading-responsive-sm">{incident.title}</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          {incident.affectedServices.length
            ? incident.affectedServices.map((s) => s.name).join(', ')
            : incident.products.length
              ? 'Affected services unavailable'
              : 'Site-wide'}
        </p>
      </header>
      <ol className="grid gap-2">
        {incident.updates.map((update) => (
          <li key={update._id} className="rounded-2xl bg-card px-5 py-4 text-card-foreground">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className={`text-sm font-medium capitalize ${UPDATE_TONE[update.status]}`}>
                {update.status}
              </span>
              <IncidentTime iso={update.createdAt} />
            </div>
            <p className="mt-2 whitespace-pre-wrap text-pretty">{update.body}</p>
          </li>
        ))}
      </ol>
    </article>
  );
}
