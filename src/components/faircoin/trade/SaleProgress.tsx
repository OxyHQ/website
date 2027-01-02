import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { RiCheckLine } from '@oxy.so/bloom/icons/RiCheckLine';
import { RiFileCopyLine } from '@oxy.so/bloom/icons/RiFileCopyLine';
import { RiInformationLine } from '@oxy.so/bloom/icons/RiInformationLine';
import { useAccount } from 'wagmi';
import { useDepositStatus, useFairAddressCheck } from '../../../hooks/use-faircoin-swap';
import { useCopyToClipboard } from '../../../lib/useCopyToClipboard';
import { formatFair } from '../../../lib/swap/amounts';
import { FALLBACK_MIN_DEPOSIT_SATS } from '../../../lib/swap/config';
import { looksLikeFairAddress } from '../../../lib/swap/fair-address';
import SuccessCheckmark from '../app/SuccessCheckmark';
import { useFairCoinCopy } from '../copy';
import { fill, formatPayout } from './format';
import { failureMessage } from './messages';
import { Notice, Panel, PrimaryButton, SecondaryButton, StepList } from './parts';
import { useOnceWhen } from './useOnceWhen';
import type { SaleRun } from './useTradeRunner';
import WalletPicker from './WalletPicker';

/** Follows a sale from the reader's FAIR transfer to the USDC or ETH landing in their wallet. */
export default function SaleProgress({
  run,
  minSats,
  onMinted,
  onRetry,
  onReturn,
  onReset,
}: {
  run: SaleRun;
  minSats: bigint | null;
  /** The bridge minted the deposit: sell it. */
  onMinted: (mintedWei: bigint) => void;
  onRetry: () => void;
  onReturn: (fairAddress: string) => void;
  onReset: () => void;
}) {
  const { trade } = useFairCoinCopy();
  const account = useAccount();
  const { copied, copy } = useCopyToClipboard(1_500);
  const [returning, setReturning] = useState(false);
  const [returnAddress, setReturnAddress] = useState('');

  const waiting = run.phase === 'deposit';
  const deposit = useDepositStatus(waiting ? run.depositId : null);
  const status = deposit.data ?? null;
  const connectedAsOwner = account.address?.toLowerCase() === run.owner.toLowerCase();
  const minted = status?.status === 'MINTED' && status.mintedWei > 0n ? status.mintedWei : null;

  // The swap is the reader's own signature: start it the moment the deposit is minted,
  // and as soon as their wallet is connected if it was not when the deposit arrived.
  useOnceWhen(waiting && minted !== null && connectedAsOwner, () => {
    if (minted !== null) onMinted(minted);
  });

  const returnCheck = useFairAddressCheck(returnAddress);
  const returnReady = looksLikeFairAddress(returnAddress) && returnCheck.data === true;

  if (run.phase === 'sold') {
    return (
      <div className="flex flex-col items-center gap-5 text-center" role="status">
        <SuccessCheckmark />
        <div>
          <h2 className="text-2xl leading-heading tracking-[-.02em]">{trade.sellSoldTitle}</h2>
          <p className="mx-auto mt-2 max-w-[380px] text-base leading-relaxed text-muted-foreground">
            {run.payout
              ? fill(trade.sellSoldAmount, {
                  amount: formatPayout(BigInt(run.payout), run.currency),
                  currency: run.currency,
                })
              : fill(trade.sellSoldBody, { currency: run.currency })}
          </p>
        </div>
        <SecondaryButton onClick={onReset}>{trade.sellMore}</SecondaryButton>
      </div>
    );
  }

  const phase = run.phase === 'deposit' ? (minted ? 'swap' : 'send') : 'swap';
  const states = {
    send: phase === 'send' ? 'active' : 'done',
    received: phase === 'send' ? 'todo' : 'done',
    swap: phase === 'swap' ? 'active' : 'todo',
    done: 'todo',
  } as const;
  const steps = [
    { id: 'send', state: states.send, title: trade.sellStepSend },
    { id: 'received', state: phase === 'send' ? 'todo' : 'done', title: trade.sellStepReceived },
    {
      id: 'swap',
      state: phase === 'swap' ? ('active' as const) : ('todo' as const),
      title: fill(trade.sellStepSwap, { currency: run.currency }),
      hint:
        phase === 'swap' && run.phase !== 'stuck'
          ? run.busy
            ? trade.confirmInWallet
            : trade.sellReady
          : undefined,
    },
    { id: 'done', state: states.done, title: fill(trade.sellStepDone, { currency: run.currency }) },
  ] as const;

  const statusLine =
    status?.status === 'FAILED'
      ? trade.sellFailed
      : status?.held
        ? trade.sellHeld
        : status?.status === 'DETECTED' || status?.status === 'CONFIRMED'
          ? trade.sellDetected
          : status?.status === 'MINTING'
            ? trade.sellMinting
            : trade.sellWaiting;

  const minimum = formatFair(minSats ?? FALLBACK_MIN_DEPOSIT_SATS);

  return (
    <div className="flex flex-col gap-5">
      {run.phase === 'deposit' ? (
        <Panel>
          <h2 className="text-xl leading-heading tracking-[-.01em]">{trade.sellDepositTitle}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {fill(trade.sellDepositBody, { amount: formatFair(run.amountSats) })}
          </p>

          <div className="mt-4 flex flex-col items-center gap-4">
            <div className="faircoin-editorial rounded-2xl bg-card p-3">
              <QRCodeSVG
                value={run.depositAddress}
                size={176}
                bgColor="var(--card)"
                fgColor="var(--foreground)"
                level="M"
                marginSize={0}
                title={trade.scanQr}
                className="size-[176px]"
              />
            </div>
            <p className="text-xs text-muted-foreground">{trade.scanQr}</p>
          </div>

          <div className="mt-4">
            <p className="text-xs text-muted-foreground">{trade.depositAddress}</p>
            <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-border bg-popover/60 py-1.5 pl-3 pr-1.5">
              <code dir="ltr" className="min-w-0 flex-1 break-all font-mono text-sm">
                {run.depositAddress}
              </code>
              <button
                type="button"
                onClick={() => void copy(run.depositAddress)}
                aria-label={copied ? trade.copied : `${trade.copy}: ${trade.depositAddress}`}
                className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
              >
                {copied ? (
                  <RiCheckLine width={18} height={18} fill="currentColor" />
                ) : (
                  <RiFileCopyLine width={18} height={18} fill="currentColor" />
                )}
              </button>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-border px-3.5 py-3 text-sm">
            <span aria-hidden="true" className="mt-0.5 inline-flex shrink-0 text-muted-foreground">
              <RiInformationLine width={16} height={16} fill="currentColor" />
            </span>
            <div>
              <p className="font-medium">{fill(trade.sellMinimumTitle, { min: minimum })}</p>
              <p className="mt-0.5 text-muted-foreground">
                {fill(trade.sellMinimumBody, { min: minimum })}
              </p>
            </div>
          </div>
        </Panel>
      ) : null}

      <Panel>
        <StepList label={trade.progressLabel} steps={steps} />
        {run.phase === 'deposit' ? (
          <p
            role="status"
            className={`mt-4 text-sm ${status?.status === 'FAILED' ? 'text-error-text' : 'text-muted-foreground'}`}
          >
            {statusLine}
          </p>
        ) : null}
      </Panel>

      {run.phase === 'deposit' && minted !== null && !connectedAsOwner ? (
        <>
          <p className="text-center text-sm text-muted-foreground">{trade.recoverySaleBody}</p>
          <WalletPicker />
        </>
      ) : null}

      {run.phase === 'deposit' && status?.status === 'FAILED' ? (
        <SecondaryButton onClick={onReset}>{trade.startOver}</SecondaryButton>
      ) : null}

      {run.phase === 'stuck' ? (
        <>
          <Notice tone="warning" title={trade.stuckTitle}>
            {run.failure ? `${failureMessage(run.failure, trade)} ` : null}
            {trade.stuckBody}
          </Notice>
          {!connectedAsOwner ? (
            <WalletPicker />
          ) : returning ? (
            <Panel>
              <label htmlFor="return-address" className="text-sm text-muted-foreground">
                {trade.returnTo}
              </label>
              <input
                id="return-address"
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder={trade.addressPlaceholder}
                value={returnAddress}
                onChange={(event) => setReturnAddress(event.target.value.trim())}
                className="mt-2.5 w-full rounded-xl border border-border bg-popover/60 px-3 py-2.5 font-mono text-sm focus:border-primary focus:outline-none"
              />
              {returnAddress.length > 0 && !returnReady ? (
                <p className="mt-2 text-xs font-medium text-error-text" role="status">
                  {looksLikeFairAddress(returnAddress)
                    ? returnCheck.isPending
                      ? trade.addressChecking
                      : trade.addressRejected
                    : trade.addressInvalid}
                </p>
              ) : null}
              <div className="mt-4 flex flex-col gap-2.5">
                <PrimaryButton
                  disabled={!returnReady || run.busy}
                  busy={run.busy}
                  onClick={() => onReturn(returnAddress)}
                >
                  {trade.returnConfirm}
                </PrimaryButton>
                <SecondaryButton onClick={() => setReturning(false)}>
                  {trade.cancel}
                </SecondaryButton>
              </div>
            </Panel>
          ) : (
            <div className="flex flex-col gap-2.5">
              <PrimaryButton onClick={onRetry} busy={run.busy} disabled={run.busy}>
                {trade.tryAgain}
              </PrimaryButton>
              <SecondaryButton onClick={() => setReturning(true)}>
                {trade.returnFair}
              </SecondaryButton>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
