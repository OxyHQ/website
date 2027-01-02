import { Button } from '@oxy.so/bloom/button';
import { supportErrorKind } from '../../../lib/support-staff/client';
import { useSupportText } from '../../../lib/support-staff/context';

/**
 * What the last action did. The status line is always in the page, empty until
 * there is something to say: a screen reader announces a change to a live
 * region it already knows, not one that arrives with its text.
 */
export function ActionFeedback({
  error,
  hint,
  done,
}: {
  error: unknown;
  /** Said after the error: what became of what the person typed. */
  hint?: string;
  done: string | null;
}) {
  const { t } = useSupportText();
  return (
    <>
      <p role="status" className="text-sm text-success-text empty:hidden">
        {error ? null : done}
      </p>
      {error ? (
        <p role="alert" className="text-sm text-error-text">
          {t(`errors.${supportErrorKind(error)}`)}
          {hint ? ` ${hint}` : null}
        </p>
      ) : null}
    </>
  );
}

/** A read that failed with nothing to show in its place. */
export function LoadFailure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useSupportText();
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-xl border border-border p-4"
    >
      <p className="text-sm text-error-text">{t(`errors.${supportErrorKind(error)}`)}</p>
      <Button appearance="outline" tone="neutral" onPress={onRetry}>
        {t('gate.retry')}
      </Button>
    </div>
  );
}
