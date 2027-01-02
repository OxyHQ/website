import { Badge } from '@oxy.so/bloom/badge';
import type { StaffMessage } from '../../../lib/support-staff/client';
import { useSupportText } from '../../../lib/support-staff/context';
import { DeliveryBadge } from './SupportBadges';

/** The customer on one side, whoever answers them on the other, asides across the full width. */
function bubbleClass(message: StaffMessage): string {
  if (message.internal) return 'border-2 border-dashed border-warning bg-warning-subtle';
  if (message.senderType === 'customer') return 'me-auto max-w-[85%] bg-surface';
  if (message.senderType === 'system') return 'border border-border';
  return 'ms-auto max-w-[85%] border border-border bg-background';
}

export default function SupportTranscript({ messages }: { messages: readonly StaffMessage[] }) {
  const { t } = useSupportText();
  return (
    <section aria-labelledby="support-transcript">
      <h3 id="support-transcript" className="text-base font-semibold text-foreground">
        {t('transcript.heading')}
      </h3>
      {messages.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{t('transcript.empty')}</p>
      ) : (
        <ol className="mt-3 flex flex-col gap-3">
          {messages.map((message) => (
            <Message key={message.id} message={message} />
          ))}
        </ol>
      )}
    </section>
  );
}

function Message({ message }: { message: StaffMessage }) {
  const { t, dateTime } = useSupportText();
  return (
    <li
      data-support-message={message.internal ? 'internal' : message.senderType}
      className={`rounded-xl p-3 ${bubbleClass(message)}`}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{t(`transcript.${message.senderType}`)}</span>
        {message.senderName && <bdi>{message.senderName}</bdi>}
        <time dateTime={message.createdAt}>{dateTime(message.createdAt)}</time>
        {message.internal && (
          <Badge
            size="label-small"
            appearance="solid"
            tone="warning"
            content={t('transcript.internal')}
          />
        )}
        {message.via === 'email' && (
          <Badge
            size="label-small"
            appearance="outline"
            tone="neutral"
            content={t('transcript.viaEmail')}
          />
        )}
        <DeliveryBadge delivery={message.emailDelivery} />
      </div>
      <p dir="auto" className="mt-1.5 whitespace-pre-wrap break-words text-sm text-foreground">
        {message.body}
      </p>
      {message.attachments.length > 0 && (
        <div className="mt-2 text-xs text-muted-foreground">
          {t('transcript.attachments')}
          <ul className="mt-1 list-disc ps-4">
            {message.attachments.map((attachment, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: two attachments may share a name, and the list never reorders
              <li key={index} className="break-all">
                <bdi>{attachment.filename}</bdi>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}
