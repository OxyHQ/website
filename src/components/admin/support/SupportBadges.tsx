import { Badge } from '@oxy.so/bloom/badge';
import type { BloomTone } from '@oxy.so/bloom/appearance';
import type { EmailDelivery, TicketStatus, TicketSummary } from '../../../lib/support-staff/client';
import { useSupportText } from '../../../lib/support-staff/context';

const STATUS_TONE: Record<TicketStatus, BloomTone> = {
  open: 'info',
  pending: 'neutral',
  resolved: 'success',
  closed: 'neutral',
};

const DELIVERY_TONE: Record<Exclude<EmailDelivery, 'none'>, BloomTone> = {
  pending: 'neutral',
  sent: 'success',
  failed: 'danger',
};

export function TicketBadges({ ticket }: { ticket: TicketSummary }) {
  const { t } = useSupportText();
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <Badge
        size="label-small"
        appearance="subtle"
        tone={STATUS_TONE[ticket.status]}
        content={t(`status.${ticket.status}`)}
      />
      {ticket.awaitingStaff && (
        <Badge size="label-small" appearance="subtle" tone="accent" content={t('list.awaiting')} />
      )}
      <Badge
        size="label-small"
        appearance="outline"
        tone="neutral"
        content={t(`category.${ticket.category}`)}
      />
      <Badge
        size="label-small"
        appearance="outline"
        tone="neutral"
        content={t(`channel.${ticket.channel}`)}
      />
      <Badge
        size="label-small"
        appearance="subtle"
        tone={ticket.identity === 'account' ? 'success' : 'warning'}
        content={t(`identity.${ticket.identity}`)}
      />
    </span>
  );
}

export function DeliveryBadge({ delivery }: { delivery: EmailDelivery }) {
  const { t } = useSupportText();
  if (delivery === 'none') return null;
  return (
    <Badge
      size="label-small"
      appearance="subtle"
      tone={DELIVERY_TONE[delivery]}
      content={t(`delivery.${delivery}`)}
    />
  );
}
