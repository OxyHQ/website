import { useTranslation } from '../../../lib/i18n';
import {
  isCatalogUnpublished,
  snapshotAgeInDays,
  STALE_SNAPSHOT_DAYS,
} from '../../../lib/ai/snapshot';
import type { PublicCatalog } from '../../../lib/ai/catalog';

/**
 * The freshness line, shown only when it changes what a reader should do.
 *
 * A snapshot younger than the threshold gets nothing at all: a "last updated"
 * stamp on every page teaches people to ignore it, which is exactly the wrong
 * reflex for the day it matters.
 */
export function CatalogFreshness({ catalog }: { catalog: PublicCatalog }) {
  const { t } = useTranslation();
  if (isCatalogUnpublished(catalog)) return null;
  const age = snapshotAgeInDays(catalog);
  const stamp = formatDate(catalog.generatedAt);

  return (
    <p className="text-sm text-muted-foreground">
      {t('ai.models.priceVersion', { version: catalog.priceVersion, date: stamp })}
      {age !== undefined && age >= STALE_SNAPSHOT_DAYS && (
        <span className="ms-2 text-warning-text">{t('ai.models.staleNotice')}</span>
      )}
    </p>
  );
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString().slice(0, 10);
}
