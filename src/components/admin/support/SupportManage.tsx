import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@oxy.so/bloom/button';
import {
  TICKET_STATUSES,
  type TicketDetail,
  type TicketStatus,
  type TicketSummary,
} from '../../../lib/support-staff/client';
import { supportKeys, useSupportDesk, useSupportText } from '../../../lib/support-staff/context';
import OptionSelect from '../../ui/OptionSelect';
import { LabeledTextField } from '../LabeledTextField';
import { ActionFeedback } from './SupportFeedback';

type Change =
  | { type: 'status'; status: TicketStatus }
  | { type: 'assign'; assignee: 'me' | null | { username: string } };

/** Whose ticket it is and where it stands. */
export default function SupportManage({ ticket }: { ticket: TicketDetail }) {
  const { t } = useSupportText();
  const desk = useSupportDesk();
  const queryClient = useQueryClient();
  const [username, setUsername] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: (change: Change): Promise<{ ticket: TicketSummary }> =>
      change.type === 'status'
        ? desk.client.setStatus(desk.tenant.id, ticket.id, change.status)
        : desk.client.assign(desk.tenant.id, ticket.id, change.assignee),
    onMutate: () => setDone(null),
    onSuccess: (_answer, change) => {
      if (change.type === 'status') {
        setDone(t('manage.statusChanged', { status: t(`status.${change.status}`) }));
        return;
      }
      setDone(change.assignee === null ? t('manage.unassignedDone') : t('manage.assigned'));
      setUsername('');
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: supportKeys.thread(desk, ticket.id) }),
        queryClient.invalidateQueries({ queryKey: supportKeys.tickets(desk) }),
      ]),
  });
  const assignee = ticket.assigneeName ?? ticket.assigneeId;
  const handle = username.trim().replace(/^@/, '');
  const assignByName = () => {
    if (handle && !mutation.isPending)
      mutation.mutate({ type: 'assign', assignee: { username: handle } });
  };

  return (
    <section
      aria-labelledby="support-manage"
      className="flex flex-col gap-4 rounded-xl border border-border p-4"
    >
      <h3 id="support-manage" className="text-base font-semibold text-foreground">
        {t('manage.heading')}
      </h3>
      <div className="flex max-w-xs flex-col gap-1.5">
        <span aria-hidden="true" className="text-sm text-foreground">
          {t('manage.status')}
        </span>
        <OptionSelect
          label={t('manage.status')}
          value={ticket.status}
          disabled={mutation.isPending}
          onValueChange={(value) => {
            if (value !== ticket.status)
              mutation.mutate({ type: 'status', status: value as TicketStatus });
          }}
          options={TICKET_STATUSES.map((value) => ({ value, label: t(`status.${value}`) }))}
        />
      </div>
      <div className="flex flex-col gap-2">
        <p className="break-words text-sm text-foreground">
          {assignee ? t('list.assignedTo', { name: assignee }) : t('list.unassigned')}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            appearance="outline"
            tone="neutral"
            disabled={mutation.isPending || ticket.assigneeId === desk.staffId}
            onPress={() => mutation.mutate({ type: 'assign', assignee: 'me' })}
          >
            {t('manage.assignToMe')}
          </Button>
          <Button
            appearance="subtle"
            tone="neutral"
            disabled={mutation.isPending || ticket.assigneeId === null}
            onPress={() => mutation.mutate({ type: 'assign', assignee: null })}
          >
            {t('manage.unassign')}
          </Button>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 max-w-xs flex-1 basis-48">
            <LabeledTextField
              label={t('manage.username')}
              value={username}
              onValueChange={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              disabled={mutation.isPending}
              onSubmitEditing={assignByName}
            />
          </div>
          <Button
            appearance="outline"
            tone="neutral"
            disabled={!handle || mutation.isPending}
            onPress={assignByName}
          >
            {t('manage.assign')}
          </Button>
        </div>
      </div>
      <ActionFeedback error={mutation.error} done={done} />
    </section>
  );
}
