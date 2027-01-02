import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Button } from '@oxy.so/bloom/button';
import { Checkbox } from '@oxy.so/bloom/checkbox';
import * as Skeleton from '@oxy.so/bloom/skeleton';
import { Link } from '../../../lib/navigation';
import {
  ACTIVE_STATUSES,
  EMPTY_FILTERS,
  supportErrorKind,
  TICKET_CATEGORIES,
  TICKET_CHANNELS,
  TICKET_STATUSES,
  type SupportTenant,
  type TicketCounts,
  type TicketFilters,
  type TicketStatus,
  type TicketSummary,
} from '../../../lib/support-staff/client';
import { supportKeys, useSupportDesk, useSupportText } from '../../../lib/support-staff/context';
import OptionSelect from '../../ui/OptionSelect';
import { LabeledTextField } from '../LabeledTextField';
import { TicketBadges } from './SupportBadges';
import { LoadFailure } from './SupportFeedback';

const sameStatuses = (a: readonly TicketStatus[], b: readonly TicketStatus[]) =>
  a.length === b.length && a.every((status) => b.includes(status));

export default function SupportInbox({
  filters,
  onFiltersChange,
  tenants,
  onTenantChange,
}: {
  filters: TicketFilters;
  onFiltersChange: (filters: TicketFilters) => void;
  tenants: readonly SupportTenant[];
  onTenantChange: (tenantId: string) => void;
}) {
  const { t } = useSupportText();
  const desk = useSupportDesk();
  const query = useInfiniteQuery({
    queryKey: [...supportKeys.tickets(desk), filters],
    queryFn: ({ pageParam, signal }) =>
      desk.client.tickets(desk.tenant.id, filters, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: 15_000,
    refetchInterval: 60_000,
    retry: (failures, error) => supportErrorKind(error) === 'unavailable' && failures < 1,
    // Keep the rows while a filter's answer is on its way, for the same inbox only.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[3] === desk.tenant.id && previousQuery.queryKey[2] === desk.staffId
        ? previous
        : undefined,
  });
  // A ticket that moved up between two page loads is on both; it is one row.
  const tickets = [
    ...new Map(
      (query.data?.pages ?? [])
        .flatMap((page) => page.tickets)
        .map((ticket) => [ticket.id, ticket]),
    ).values(),
  ];

  return (
    <div className="flex flex-col gap-6">
      <InboxFilters
        filters={filters}
        counts={query.data?.pages[0]?.counts}
        onChange={onFiltersChange}
        tenants={tenants}
        onTenantChange={onTenantChange}
      />

      <section aria-label={t('list.label')} aria-busy={query.isFetching}>
        {query.isPending && (
          <div role="status" className="flex flex-col gap-3">
            {['first', 'second', 'third'].map((row) => (
              <Skeleton.Box key={row} width="100%" height={84} borderRadius={12} />
            ))}
            <span className="sr-only">{t('list.loading')}</span>
          </div>
        )}
        {query.isError && (
          <div className={tickets.length > 0 ? 'mb-3' : undefined}>
            <LoadFailure
              error={query.error}
              onRetry={() =>
                void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())
              }
            />
          </div>
        )}
        {query.isSuccess && tickets.length === 0 && (
          <p role="status" className="py-8 text-center text-sm text-muted-foreground">
            {t('list.empty')}
          </p>
        )}
        {tickets.length > 0 && (
          <ul className="divide-y divide-border rounded-2xl border border-border">
            {tickets.map((ticket) => (
              <TicketRow key={ticket.id} ticket={ticket} />
            ))}
          </ul>
        )}
        {query.hasNextPage && (
          <div className="mt-4 flex justify-center">
            <Button
              appearance="outline"
              tone="neutral"
              loading={query.isFetchingNextPage}
              onPress={() => void query.fetchNextPage()}
            >
              {t('list.loadMore')}
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}

function TicketRow({ ticket }: { ticket: TicketSummary }) {
  const { t, messageCount, dateTime } = useSupportText();
  const assignee = ticket.assigneeName ?? ticket.assigneeId;
  return (
    <li>
      <Link
        to={`/admin/support/${encodeURIComponent(ticket.id)}`}
        className="flex flex-col gap-2 px-4 py-3 hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span
            className={`min-w-0 break-words text-sm text-foreground ${ticket.awaitingStaff ? 'font-semibold' : 'font-medium'}`}
          >
            <bdi>{ticket.subject || t('list.noSubject')}</bdi>
          </span>
          <time dateTime={ticket.lastMessageAt} className="text-xs text-muted-foreground">
            {t('list.lastMessage', { date: dateTime(ticket.lastMessageAt) })}
          </time>
        </span>
        <span className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <bdi className="break-all">
            {ticket.requesterName ?? ticket.requesterEmail ?? t('list.unknownCustomer')}
          </bdi>
          <span>{messageCount(ticket.messageCount)}</span>
          <span>{assignee ? t('list.assignedTo', { name: assignee }) : t('list.unassigned')}</span>
        </span>
        <TicketBadges ticket={ticket} />
      </Link>
    </li>
  );
}

function InboxFilters({
  filters,
  counts,
  onChange,
  tenants,
  onTenantChange,
}: {
  filters: TicketFilters;
  counts: TicketCounts | undefined;
  onChange: (filters: TicketFilters) => void;
  tenants: readonly SupportTenant[];
  onTenantChange: (tenantId: string) => void;
}) {
  const { t, number } = useSupportText();
  const { tenant } = useSupportDesk();
  const [search, setSearch] = useState(filters.search);
  const set = (change: Partial<TicketFilters>) => onChange({ ...filters, ...change });
  const counted = (label: string, count: number | undefined) =>
    count === undefined ? label : `${label} (${number(count)})`;

  const statusChoices: { id: string; label: string; statuses: readonly TicketStatus[] }[] = [
    {
      id: 'active',
      label: counted(t('filters.active'), counts && counts.open + counts.pending),
      statuses: ACTIVE_STATUSES,
    },
    ...TICKET_STATUSES.map((status) => ({
      id: status,
      label: counted(t(`status.${status}`), counts?.[status]),
      statuses: [status],
    })),
    { id: 'all', label: t('filters.all'), statuses: [] },
  ];

  return (
    <section
      aria-label={t('filters.heading')}
      className="flex flex-col gap-4 rounded-xl border border-border p-4"
    >
      {tenants.length > 1 && (
        <FilterSelect
          label={t('filters.tenant')}
          value={tenant.id}
          onValueChange={onTenantChange}
          options={tenants.map(({ id, name }) => ({ value: id, label: name }))}
        />
      )}
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-1.5 text-sm text-muted-foreground">{t('filters.status')}</legend>
        {statusChoices.map((choice) => {
          const pressed = sameStatuses(filters.statuses, choice.statuses);
          return (
            <Button
              key={choice.id}
              size="sm"
              appearance={pressed ? 'solid' : 'outline'}
              tone={pressed ? 'accent' : 'neutral'}
              pressed={pressed}
              onPress={() => set({ statuses: choice.statuses })}
            >
              {choice.label}
            </Button>
          );
        })}
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-3">
        <FilterSelect
          label={t('filters.category')}
          value={filters.category}
          onValueChange={(value) => set({ category: value as TicketFilters['category'] })}
          options={[
            { value: '', label: t('filters.anyCategory') },
            ...TICKET_CATEGORIES.map((value) => ({ value, label: t(`category.${value}`) })),
          ]}
        />
        <FilterSelect
          label={t('filters.channel')}
          value={filters.channel}
          onValueChange={(value) => set({ channel: value as TicketFilters['channel'] })}
          options={[
            { value: '', label: t('filters.anyChannel') },
            ...TICKET_CHANNELS.map((value) => ({ value, label: t(`channel.${value}`) })),
          ]}
        />
        <FilterSelect
          label={t('filters.assignee')}
          value={filters.assignee}
          onValueChange={(value) => set({ assignee: value as TicketFilters['assignee'] })}
          options={[
            { value: '', label: t('filters.anyAssignee') },
            { value: 'me', label: t('filters.me') },
            {
              value: 'unassigned',
              label: counted(t('filters.unassigned'), counts?.unassigned),
            },
          ]}
        />
      </div>
      <Checkbox
        label={t('filters.awaitingStaff')}
        checked={filters.awaitingStaff}
        onCheckedChange={(awaitingStaff) => set({ awaitingStaff })}
      />
      <search className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-56">
          <LabeledTextField
            label={t('filters.search')}
            value={search}
            onValueChange={setSearch}
            placeholder={t('filters.searchPlaceholder')}
            onSubmitEditing={() => set({ search })}
          />
        </div>
        <Button appearance="outline" tone="neutral" onPress={() => set({ search })}>
          {t('filters.searchAction')}
        </Button>
        <Button
          appearance="subtle"
          tone="neutral"
          onPress={() => {
            setSearch('');
            onChange(EMPTY_FILTERS);
          }}
        >
          {t('filters.clear')}
        </Button>
      </search>
    </section>
  );
}

function FilterSelect({
  label,
  ...select
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span aria-hidden="true" className="text-sm text-muted-foreground">
        {label}
      </span>
      <OptionSelect label={label} {...select} />
    </div>
  );
}
