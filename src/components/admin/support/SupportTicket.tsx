import { useEffect, useRef, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { RiArrowLeftLine } from '@oxy.so/bloom/icons/RiArrowLeftLine';
import * as Skeleton from '@oxy.so/bloom/skeleton';
import { Link } from '../../../lib/navigation';
import {
  supportErrorKind,
  type TicketDetail,
  type TicketThread,
} from '../../../lib/support-staff/client';
import {
  supportKeys,
  useSupportDesk,
  useSupportText,
  type SupportDesk,
} from '../../../lib/support-staff/context';
import { TicketBadges } from './SupportBadges';
import SupportComposer from './SupportComposer';
import SupportDecisions from './SupportDecisions';
import { LoadFailure } from './SupportFeedback';
import SupportManage from './SupportManage';
import SupportTranscript from './SupportTranscript';

/** While a reply's email is on its way its state changes soon; otherwise look now and then. */
function pollInterval(thread: TicketThread | undefined): number {
  return thread?.messages.some((message) => message.emailDelivery === 'pending') ? 10_000 : 60_000;
}

export default function SupportTicket() {
  const { ticketId = '' } = useParams();
  const { t } = useSupportText();
  const desk = useSupportDesk();
  const query = useQuery({
    queryKey: supportKeys.thread(desk, ticketId),
    queryFn: ({ signal }) => desk.client.thread(desk.tenant.id, ticketId, signal),
    staleTime: 5_000,
    refetchInterval: ({ state }) => pollInterval(state.data),
    retry: (failures, error) => supportErrorKind(error) === 'unavailable' && failures < 1,
  });

  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/admin/support"
        className="inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground"
      >
        <span aria-hidden="true" className="inline-flex rtl:-scale-x-100">
          <RiArrowLeftLine width={16} height={16} fill="currentColor" />
        </span>
        {t('ticket.back')}
      </Link>
      {query.isPending && (
        <div role="status" className="flex flex-col gap-3">
          <Skeleton.Box width={240} height={24} borderRadius={4} />
          <Skeleton.Box width="100%" height={160} borderRadius={12} />
          <span className="sr-only">{t('ticket.loading')}</span>
        </div>
      )}
      {query.isError && <LoadFailure error={query.error} onRetry={() => void query.refetch()} />}
      {/* Keyed by ticket: a draft written for one customer never shows up under another. */}
      {query.data && <Thread key={ticketId} desk={desk} thread={query.data} />}
    </div>
  );
}

function Thread({ desk, thread }: { desk: SupportDesk; thread: TicketThread }) {
  const { ticket, messages, decisions } = thread;
  const { t } = useSupportText();
  const queryClient = useQueryClient();
  const heading = useRef<HTMLHeadingElement>(null);
  // Opening a ticket replaces the list, so the keyboard starts at its subject.
  useEffect(() => heading.current?.focus(), []);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: supportKeys.thread(desk, ticket.id) }),
      queryClient.invalidateQueries({ queryKey: supportKeys.tickets(desk) }),
    ]);

  return (
    <>
      <header className="flex flex-col gap-2">
        <h3
          ref={heading}
          tabIndex={-1}
          className="break-words text-lg font-semibold text-foreground outline-none"
        >
          <bdi>{ticket.subject || t('list.noSubject')}</bdi>
        </h3>
        <TicketBadges ticket={ticket} />
      </header>
      <TicketFacts ticket={ticket} />
      <SupportManage ticket={ticket} />
      <SupportTranscript messages={messages} />
      <SupportComposer
        id="support-reply"
        heading={t('reply.heading')}
        label={t('reply.label')}
        hint={t(replyRoute(ticket), { email: ticket.requesterEmail ?? '' })}
        action={t('reply.send')}
        busyAction={t('reply.sending')}
        doneMessage={t('reply.sent')}
        send={async (input) => {
          await desk.client.reply(desk.tenant.id, ticket.id, input);
          // The confirmation follows the thread on screen: not "Reply sent." before the reply is in it.
          await refresh();
        }}
      />
      <SupportComposer
        internal
        id="support-note"
        heading={t('note.heading')}
        label={t('note.label')}
        hint={t('note.hint')}
        action={t('note.add')}
        busyAction={t('note.adding')}
        doneMessage={t('note.added')}
        send={async (input) => {
          await desk.client.note(desk.tenant.id, ticket.id, input);
          // The confirmation follows the thread on screen: not "Note added." before the note is in it.
          await refresh();
        }}
      />
      <SupportDecisions ticket={ticket} decisions={decisions} />
    </>
  );
}

/** Where a reply goes: by email whenever there is an address, in the chat for a chat ticket. */
function replyRoute(ticket: TicketDetail) {
  if (ticket.channel === 'widget') return ticket.requesterEmail ? 'reply.toBoth' : 'reply.toWidget';
  return ticket.requesterEmail ? 'reply.toEmail' : 'reply.unreachable';
}

function TicketFacts({ ticket }: { ticket: TicketDetail }) {
  const { t, dateTime, languageName } = useSupportText();
  const facts: [string, ReactNode][] = [
    [t('ticket.name'), ticket.requesterName],
    [t('ticket.email'), ticket.requesterEmail ?? t('ticket.noEmail')],
    [t('ticket.account'), ticket.userId],
    [t('ticket.language'), ticket.locale && languageName(ticket.locale)],
    [t('ticket.opened'), dateTime(ticket.createdAt)],
    [t('ticket.resolvedAt'), ticket.resolvedAt && dateTime(ticket.resolvedAt)],
    [t('ticket.reason'), ticket.reason],
    [t('ticket.context'), ticket.clientContext],
    [t('ticket.aiNotice'), ticket.aiNoticeVersion],
  ];
  return (
    <section aria-label={t('ticket.details')} className="rounded-xl border border-border p-4">
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {facts.map(([label, value]) =>
          value ? (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="break-words text-sm text-foreground">
                <bdi>{value}</bdi>
              </dd>
            </div>
          ) : null,
        )}
      </dl>
    </section>
  );
}
