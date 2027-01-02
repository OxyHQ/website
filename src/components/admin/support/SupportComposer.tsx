import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@oxy.so/bloom/button';
import { Textarea } from '@oxy.so/bloom/textarea';
import { MESSAGE_MAX_LENGTH } from '../../../lib/support-staff/client';
import { useSupportText } from '../../../lib/support-staff/context';
import { nextAttempt, type SendAttempt } from '../../../lib/support-staff/draft';
import { ActionFeedback } from './SupportFeedback';

/**
 * One thing to write and one button. The reply and the internal note are two of
 * these, never one box with a switch: a note typed in the wrong mode would
 * reach the customer.
 */
export default function SupportComposer({
  id,
  heading,
  label,
  hint,
  action,
  busyAction,
  doneMessage,
  internal = false,
  send,
}: {
  id: string;
  heading: string;
  label: string;
  hint: string;
  action: string;
  busyAction: string;
  doneMessage: string;
  internal?: boolean;
  send: (input: { body: string; clientRequestId: string }) => Promise<unknown>;
}) {
  const { t } = useSupportText();
  const [text, setText] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const attempt = useRef<SendAttempt | null>(null);
  const mutation = useMutation({
    mutationFn: send,
    onSuccess: () => {
      attempt.current = null;
      setText('');
      setDone(doneMessage);
    },
  });
  const body = text.trim();

  const submit = () => {
    if (!body || mutation.isPending) return;
    attempt.current = nextAttempt(attempt.current, body);
    setDone(null);
    mutation.mutate({ body, clientRequestId: attempt.current.clientRequestId });
  };

  return (
    <section
      aria-labelledby={id}
      className={`flex flex-col gap-3 rounded-xl p-4 ${
        internal ? 'border-2 border-dashed border-warning' : 'border border-border'
      }`}
    >
      <h3 id={id} className="text-base font-semibold text-foreground">
        {heading}
      </h3>
      <p className="break-words text-sm text-muted-foreground">{hint}</p>
      <Textarea
        label={label}
        value={text}
        onValueChange={(next) => {
          setText(next);
          setDone(null);
        }}
        rows={internal ? 3 : 5}
        maxLength={MESSAGE_MAX_LENGTH}
        disabled={mutation.isPending}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          appearance={internal ? 'outline' : 'solid'}
          tone={internal ? 'neutral' : 'accent'}
          disabled={!body || mutation.isPending}
          onPress={submit}
        >
          {mutation.isPending ? busyAction : action}
        </Button>
        <ActionFeedback error={mutation.error} hint={t('errors.draftKept')} done={done} />
      </div>
    </section>
  );
}
