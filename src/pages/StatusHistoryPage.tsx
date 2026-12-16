import { useParams } from 'react-router-dom';
import { Link } from '../lib/navigation';
import PageShell from '../components/layout/PageShell';
import PageSection from '../components/layout/PageSection';
import Button from '../components/ui/Button';
import { useIncidentHistory } from '../api/hooks';
import IncidentCard from '../components/status/IncidentCard';
import '../styles/status.css';

export default function StatusHistoryPage() {
  const { page: pageParam } = useParams<{ page: string }>();
  const page = Math.max(1, parseInt(pageParam ?? '1', 10) || 1);
  const { data, isLoading, isError, isFetching, refetch } = useIncidentHistory(page);

  return (
    <PageShell
      seo={{
        title: 'Incident history',
        description:
          'Browse monthly incident reports for Oxy services, from initial investigation to resolution.',
        canonicalPath: `/status/history/${page}`,
      }}
      mainClassName="status-page flex-1 text-foreground"
    >
      <PageSection spacing="sm" tone="surface">
        <Link to="/status" className="status-link">
          Current status
        </Link>
        <h1 className="oxy-title mt-5">Incident history</h1>
      </PageSection>
      <PageSection spacing="sm" innerClassName="status-columns">
        {isLoading && <p role="status">Loading incident reports…</p>}
        {isError && (
          <div className="col-span-full">
            <p role="alert">
              {data
                ? 'Showing the previous results. The latest update failed.'
                : 'Incident reports are unavailable.'}
            </p>
            <Button
              className="mt-4"
              type="button"
              variant="inverse"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              Try again
            </Button>
          </div>
        )}
        {data && (
          <>
            <div className="status-category">
              <h2 className="text-heading-responsive-md">{data.label}</h2>
              <nav className="mt-3 flex flex-wrap gap-x-6" aria-label="Browse months">
                {data.page < data.pages && (
                  <Link to={`/status/history/${page + 1}`} className="status-link">
                    Previous month
                  </Link>
                )}
                {page > 1 && (
                  <Link to={`/status/history/${page - 1}`} className="status-link">
                    Next month
                  </Link>
                )}
              </nav>
            </div>
            <div className="grid min-w-0 gap-12">
              {data.incidents.length === 0 && <p>No incidents reported for {data.label}.</p>}
              {data.incidents.map((incident) => (
                <IncidentCard key={incident._id} incident={incident} />
              ))}
            </div>
          </>
        )}
      </PageSection>
    </PageShell>
  );
}
