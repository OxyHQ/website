import { useAccount } from 'wagmi';
import { RiExternalLinkLine } from '@oxy.so/bloom/icons/RiExternalLinkLine';
import { FAIRCOIN_EXPLORER_URL } from '../../../api/faircoin-explorer';
import type { WithdrawalStatusResponse } from '../../../api/faircoin-withdrawal';
import { useFaircoinWithdrawalStatus } from '../../../hooks/use-faircoin-withdrawal';
import { clearPending } from '../../../lib/swap/pending';
import { stepIds, stepStates } from '../../../lib/swap/progress';
import SuccessCheckmark from '../app/SuccessCheckmark';
import { useFairCoinCopy } from '../copy';
import { fill } from './format';
import { failureMessage } from './messages';
import { Notice, Panel, PrimaryButton, SecondaryButton, StepList } from './parts';
import type { DeliveryRun } from './useTradeRunner';
import { useOnceWhen } from './useOnceWhen';
import WalletPicker from './WalletPicker';

const BASESCAN_URL = 'https://basescan.org';

function ExternalLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 text-sm text-foreground underline-offset-4 hover:underline"
    >
      {children}
      <span aria-hidden="true" className="inline-flex">
        <RiExternalLinkLine width={14} height={14} fill="currentColor" />
      </span>
    </a>
  );
}

function arrivalText(
  status: WithdrawalStatusResponse | null | undefined,
  trade: ReturnType<typeof useFairCoinCopy>['trade'],
): string {
  switch (status?.status) {
    case 'DETECTED':
      return trade.arriveDetected;
    case 'CONFIRMED':
      return trade.arriveConfirmed;
    case 'SIGNING':
    case 'BROADCAST':
      return trade.arriveSending;
    case 'FINAL':
      return trade.arriveFinal;
    default:
      return trade.stepArriveHint;
  }
}

/** Progress of a purchase, or of FAIR being returned, from the first signature to arrival. */
export default function DeliveryProgress({
  run,
  onFinish,
  onReset,
}: {
  run: DeliveryRun;
  /** The reader's "Finish FAIR delivery". */
  onFinish: () => void;
  onReset: () => void;
}) {
  const { trade } = useFairCoinCopy();
  const account = useAccount();
  const burnTxHash = run.pending?.burnTxHash ?? null;
  const withdrawal = useFaircoinWithdrawalStatus(burnTxHash, run.phase === 'arrive');
  const status = withdrawal.data ?? null;
  const arrived = status?.status === 'FINAL';
  const failed = status?.status === 'FAILED';
  const phase = arrived ? 'done' : run.phase;

  // Once the FAIR is out, there is nothing left to resume.
  useOnceWhen(arrived, clearPending);

  const connectedAsOwner = account.address?.toLowerCase() === run.owner.toLowerCase();
  const needsSignature = !run.busy && (run.phase === 'send' || run.phase === 'swap');

  const steps = stepStates(stepIds(run.kind, run.currency), phase).map(({ id, state }) => {
    const titles = {
      approve: fill(trade.stepApprove, { currency: run.currency ?? '' }),
      swap: trade.stepSwap,
      send: trade.stepSend,
      arrive: trade.stepArrive,
    } as const;
    const hints = {
      approve: trade.stepApproveHint,
      swap: trade.stepSwapHint,
      send: trade.stepSendHint,
      arrive: arrivalText(status, trade),
    } as const;
    return {
      id,
      state,
      title: titles[id],
      hint:
        state === 'active'
          ? id === 'arrive'
            ? hints[id]
            : run.busy
              ? trade.confirmInWallet
              : hints[id]
          : undefined,
    };
  });

  if (arrived) {
    const explorerUrl = status?.fairTxid
      ? `${FAIRCOIN_EXPLORER_URL}/tx/${encodeURIComponent(status.fairTxid)}`
      : null;
    return (
      <div className="flex flex-col items-center gap-5 text-center" role="status">
        <SuccessCheckmark />
        <div>
          <h2 className="text-2xl leading-heading tracking-[-.02em]">{trade.doneTitle}</h2>
          <p className="mx-auto mt-2 max-w-[380px] text-base leading-relaxed text-muted-foreground">
            {trade.doneBody}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          {explorerUrl ? <ExternalLink href={explorerUrl}>{trade.viewFair}</ExternalLink> : null}
          {run.pending?.swapTxHash ? (
            <ExternalLink href={`${BASESCAN_URL}/tx/${run.pending.swapTxHash}`}>
              {trade.viewBase}
            </ExternalLink>
          ) : null}
        </div>
        <SecondaryButton onClick={onReset}>
          {run.kind === 'buy' ? trade.buyMore : trade.startOver}
        </SecondaryButton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {run.kind === 'buy' && run.pending && needsSignature && !run.failure ? (
        <Notice tone="warning" title={trade.recoveryTitle}>
          {trade.recoveryBody}
        </Notice>
      ) : null}

      <Panel>
        <h2 className="mb-4 text-base text-muted-foreground">
          {run.kind === 'buy' ? trade.progressTitle : trade.progressReceiveTitle}
        </h2>
        <StepList label={trade.progressLabel} steps={steps} />
      </Panel>

      {failed ? (
        <Notice tone="error">
          {trade.arriveFailed}
          {burnTxHash ? (
            <>
              {' '}
              <a
                href={`${BASESCAN_URL}/tx/${burnTxHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2"
              >
                {trade.viewBase}
              </a>
            </>
          ) : null}
        </Notice>
      ) : null}

      {run.failure ? (
        <Notice tone="error">
          {failureMessage(run.failure, trade, run.pending?.receivedWei != null)}
        </Notice>
      ) : null}

      {needsSignature && run.pending && !connectedAsOwner ? (
        <>
          <p className="text-center text-sm text-muted-foreground">{trade.recoveryConnect}</p>
          <WalletPicker />
        </>
      ) : needsSignature && run.pending ? (
        <PrimaryButton onClick={onFinish} busy={run.busy}>
          {trade.recoveryButton}
        </PrimaryButton>
      ) : null}

      {run.phase === 'arrive' && burnTxHash ? (
        <p className="text-center">
          <ExternalLink href={`${BASESCAN_URL}/tx/${burnTxHash}`}>{trade.viewBase}</ExternalLink>
        </p>
      ) : null}
    </div>
  );
}
