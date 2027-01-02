import * as Skeleton from '@oxy.so/bloom/skeleton';
import { Button } from '@oxy.so/bloom/button';
import { useSupportText } from '../../../lib/support-staff/context';
import type { SupportGate } from '../../../lib/support-staff/gate';

/** Everything the section says to somebody it cannot show tickets to. */
export default function SupportGateNotice({
  gate,
  onSignIn,
  onRetry,
}: {
  gate: Exclude<SupportGate, { state: 'staff' }>;
  onSignIn: () => void;
  onRetry: () => void;
}) {
  const { t } = useSupportText();

  if (gate.state === 'checking')
    return (
      <div role="status" className="flex flex-col gap-3">
        <Skeleton.Box width={160} height={20} borderRadius={4} />
        <Skeleton.Box width={260} height={12} borderRadius={4} />
        <span className="sr-only">{t('gate.checking')}</span>
      </div>
    );

  const notice = {
    'signed-out': {
      title: t('gate.signedOutTitle'),
      body: t('gate.signedOutBody'),
      action: { label: t('gate.signIn'), onPress: onSignIn },
    },
    'not-staff': {
      title: t('gate.notStaffTitle'),
      body: t('gate.notStaffBody', {
        permission: gate.state === 'not-staff' ? gate.permission : '',
      }),
      action: null,
    },
    unavailable: {
      title: t('gate.unavailableTitle'),
      body: t('gate.unavailableBody'),
      action: { label: t('gate.retry'), onPress: onRetry },
    },
    'no-tenants': { title: t('title'), body: t('gate.noTenants'), action: null },
  }[gate.state];

  return (
    <div
      role={gate.state === 'unavailable' ? 'alert' : undefined}
      data-support-gate={gate.state}
      className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center"
    >
      <h2 className="text-xl font-semibold text-foreground">{notice.title}</h2>
      <p className="text-pretty text-sm text-muted-foreground">{notice.body}</p>
      {notice.action && (
        <Button appearance="solid" tone="accent" onPress={notice.action.onPress}>
          {notice.action.label}
        </Button>
      )}
    </div>
  );
}
