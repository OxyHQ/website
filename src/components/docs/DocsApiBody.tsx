import { Suspense, lazy } from 'react';
import { useQuery } from '@tanstack/react-query';
import { loaderFor } from './docsApiSpec';

const DocsApiReference = lazy(() => import('./DocsApiReference'));

function LoadingReference() {
  return (
    <div>
      <h1 className="text-2xl font-medium text-foreground">Oxy REST API</h1>
      <p className="mt-3 text-sm text-muted-foreground" role="status">
        Loading API reference…
      </p>
    </div>
  );
}

export function DocsApiBody({ version }: { version: string }) {
  const { data, isError, refetch } = useQuery({
    queryKey: ['docs-api-spec', version],
    queryFn: async () => {
      const loader = loaderFor(version);
      if (!loader) throw new Error(`No OpenAPI document for version "${version}".`);
      const mod = await loader();
      return mod.default;
    },
    staleTime: Infinity,
  });

  if (isError) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-6">
        <h1 className="text-2xl font-medium text-foreground">Oxy REST API</h1>
        <p className="my-3 text-sm text-muted-foreground" role="alert">
          The API reference couldn’t load.
        </p>
        <button
          type="button"
          className="font-medium text-primary-text hover:underline"
          onClick={() => void refetch()}
        >
          Try again
        </button>
      </div>
    );
  }
  if (!data) return <LoadingReference />;
  return (
    <Suspense fallback={<LoadingReference />}>
      <DocsApiReference key={version} spec={data} />
    </Suspense>
  );
}
