import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AdmonitionContent,
  AdmonitionIcon,
  AdmonitionRoot,
  AdmonitionRow,
  AdmonitionText,
} from '@oxy.so/bloom/admonition';
import { Button } from '@oxy.so/bloom/button';
import { Textarea } from '@oxy.so/bloom/textarea';
import {
  DECISION_KINDS,
  DECISION_NOTE_MAX_LENGTH,
  DECISION_OUTCOMES,
  supportErrorKind,
  type Decision,
  type DecisionInput,
  type DecisionKind,
  type DecisionOutcome,
  type TicketDetail,
} from '../../../lib/support-staff/client';
import { supportKeys, useSupportDesk, useSupportText } from '../../../lib/support-staff/context';
import {
  formatAmountMinor,
  parseAmountMinor,
  REFUND_CURRENCIES,
} from '../../../lib/support-staff/money';
import OptionSelect from '../../ui/OptionSelect';
import { LabeledTextField } from '../LabeledTextField';
import { ActionFeedback } from './SupportFeedback';

/** Recorded decisions, and the form for the next one. Nothing here moves money or deletes anything. */
export default function SupportDecisions({
  ticket,
  decisions,
}: {
  ticket: TicketDetail;
  decisions: readonly Decision[];
}) {
  const { t } = useSupportText();
  return (
    <section
      aria-labelledby="support-decisions"
      className="flex flex-col gap-4 rounded-xl border border-border p-4"
    >
      <h3 id="support-decisions" className="text-base font-semibold text-foreground">
        {t('decisions.heading')}
      </h3>
      {ticket.identity === 'unverified' && (
        <Notice type="warning" testId="support-identity-warning">
          {t('decisions.unverified')}
        </Notice>
      )}
      <Notice type="info">{t('decisions.notExecuted')}</Notice>

      <div>
        <h4 className="text-sm font-medium text-foreground">{t('decisions.earlier')}</h4>
        {decisions.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">{t('decisions.none')}</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {decisions.map((decision) => (
              <DecisionRow key={decision.id} decision={decision} />
            ))}
          </ul>
        )}
      </div>

      <DecisionForm ticket={ticket} />
    </section>
  );
}

function Notice({
  type,
  testId,
  children,
}: {
  type: 'warning' | 'info';
  testId?: string;
  children: string;
}) {
  return (
    <div role="note" data-testid={testId}>
      <AdmonitionRoot type={type}>
        <AdmonitionRow>
          <AdmonitionIcon />
          <AdmonitionContent>
            <AdmonitionText>{children}</AdmonitionText>
          </AdmonitionContent>
        </AdmonitionRow>
      </AdmonitionRoot>
    </div>
  );
}

function DecisionRow({ decision }: { decision: Decision }) {
  const { t, locale, dateTime } = useSupportText();
  return (
    <li className="rounded-lg bg-surface p-3 text-sm text-foreground">
      <p className="flex flex-wrap gap-x-3 font-medium">
        <span>{t(`decisions.kinds.${decision.kind}`)}</span>
        <span className={decision.outcome === 'approved' ? 'text-success-text' : 'text-error-text'}>
          {t(`decisions.outcomes.${decision.outcome}`)}
        </span>
        {decision.amountMinor !== null && decision.currency && (
          <bdi>{formatAmountMinor(decision.amountMinor, decision.currency, locale)}</bdi>
        )}
      </p>
      <p dir="auto" className="mt-1 whitespace-pre-wrap break-words">
        {decision.note}
      </p>
      <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
        <span>{t('decisions.by', { name: decision.reviewerName ?? decision.reviewerId })}</span>
        <time dateTime={decision.decidedAt}>{dateTime(decision.decidedAt)}</time>
      </p>
    </li>
  );
}

function DecisionForm({ ticket }: { ticket: TicketDetail }) {
  const { t, locale, currencyName } = useSupportText();
  const desk = useSupportDesk();
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<DecisionKind>(
    ticket.category === 'account_deletion' ? 'account_deletion' : 'refund',
  );
  // No outcome is preselected: approving or denying has to be a choice.
  const [outcome, setOutcome] = useState<DecisionOutcome | ''>('');
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<string>('EUR');
  const [done, setDone] = useState<string | null>(null);
  const sending = useRef(false);

  const mutation = useMutation({
    mutationFn: (input: DecisionInput) => desk.client.decide(desk.tenant.id, ticket.id, input),
    onSuccess: () => {
      setOutcome('');
      setNote('');
      setAmount('');
      setDone(t('decisions.recorded'));
    },
    // Also after a failure: this call has no request id, so the list is what
    // tells whether a decision whose answer was lost was recorded.
    onSettled: () => {
      sending.current = false;
      return queryClient.invalidateQueries({ queryKey: supportKeys.thread(desk, ticket.id) });
    },
  });

  const needsAmount = kind === 'refund' && outcome === 'approved';
  const amountMinor = needsAmount ? parseAmountMinor(amount, currency) : null;
  const reason = note.trim();
  const ready = outcome !== '' && reason !== '' && (!needsAmount || amountMinor !== null);
  const uncertain = ['unavailable', 'unexpected'].includes(supportErrorKind(mutation.error));

  const submit = () => {
    if (!outcome || !ready || sending.current) return;
    sending.current = true;
    setDone(null);
    mutation.mutate({
      kind,
      outcome,
      note: reason,
      ...(amountMinor === null ? {} : { amountMinor, currency }),
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <h4 className="text-sm font-medium text-foreground">{t('decisions.form')}</h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <Choice
          label={t('decisions.kind')}
          value={kind}
          disabled={mutation.isPending}
          onValueChange={(value) => setKind(value as DecisionKind)}
          options={DECISION_KINDS.map((value) => ({
            value,
            label: t(`decisions.kinds.${value}`),
          }))}
        />
        <Choice
          label={t('decisions.outcome')}
          value={outcome}
          disabled={mutation.isPending}
          onValueChange={(value) => {
            setOutcome(value as DecisionOutcome);
            setDone(null);
          }}
          options={DECISION_OUTCOMES.map((value) => ({
            value,
            label: t(`decisions.outcomes.${value}`),
          }))}
        />
        {needsAmount && (
          <>
            <LabeledTextField
              label={t('decisions.amount')}
              value={amount}
              onValueChange={setAmount}
              inputMode="decimal"
              disabled={mutation.isPending}
              invalid={amount.trim() !== '' && amountMinor === null}
            />
            <Choice
              label={t('decisions.currency')}
              value={currency}
              disabled={mutation.isPending}
              onValueChange={setCurrency}
              options={REFUND_CURRENCIES.map((value) => ({ value, label: currencyName(value) }))}
            />
          </>
        )}
      </div>
      {needsAmount && amount.trim() !== '' && (
        <p
          role="status"
          className={`text-sm ${amountMinor === null ? 'text-error-text' : 'text-foreground'}`}
        >
          {amountMinor === null
            ? t('decisions.amountInvalid')
            : t('decisions.amountPreview', {
                amount: formatAmountMinor(amountMinor, currency, locale),
              })}
        </p>
      )}
      <Textarea
        label={t('decisions.note')}
        value={note}
        onValueChange={(next) => {
          setNote(next);
          setDone(null);
        }}
        rows={3}
        maxLength={DECISION_NOTE_MAX_LENGTH}
        disabled={mutation.isPending}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          appearance="outline"
          tone="neutral"
          disabled={!ready || mutation.isPending}
          onPress={submit}
        >
          {mutation.isPending ? t('decisions.recording') : t('decisions.record')}
        </Button>
        <ActionFeedback
          error={mutation.error}
          hint={uncertain ? t('decisions.checkFirst') : t('errors.draftKept')}
          done={done}
        />
      </div>
    </div>
  );
}

function Choice({
  label,
  ...select
}: {
  label: string;
  value: string;
  disabled: boolean;
  onValueChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span aria-hidden="true" className="text-sm text-foreground">
        {label}
      </span>
      <OptionSelect label={label} placeholder="—" {...select} />
    </div>
  );
}
