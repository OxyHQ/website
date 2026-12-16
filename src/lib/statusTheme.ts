import type { ServiceStatusValue } from '../api/hooks';

export const STATUS_LABEL: Record<ServiceStatusValue, string> = {
  operational: 'Operational',
  degraded: 'Degraded',
  down: 'Outage',
  unknown: 'Unknown',
};

export const STATUS_DOT: Record<ServiceStatusValue, string> = {
  operational: 'bg-success',
  degraded: 'bg-warning',
  down: 'bg-error',
  unknown: 'bg-muted-foreground/50',
};
