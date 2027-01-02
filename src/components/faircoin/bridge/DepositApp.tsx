/**
 * DepositApp — the FAIR → WFAIR deposit page (`/bridge/deposit/`).
 *
 * Wizard:
 *   1. ADDRESS — the reader enters the Base address that receives WFAIR.
 *   2. DEPOSIT — the bridge's FairCoin deposit address, the minimum deposit and
 *                the deposit's status until WFAIR is minted.
 *
 * The bridge is asked for an address only when the form is submitted, never on
 * load. Once one exists its ID lives in the URL (`?intent=`), so a reload or a
 * saved link follows the same deposit instead of asking for a second address.
 */
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { isAddress } from 'viem';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { RiCheckLine } from '@oxy.so/bloom/icons/RiCheckLine';
import { RiErrorWarningLine } from '@oxy.so/bloom/icons/RiErrorWarningLine';
import { RiExternalLinkLine } from '@oxy.so/bloom/icons/RiExternalLinkLine';
import { RiFileCopyLine } from '@oxy.so/bloom/icons/RiFileCopyLine';
import { RiInformationLine } from '@oxy.so/bloom/icons/RiInformationLine';
import { RiLoader4Line } from '@oxy.so/bloom/icons/RiLoader4Line';
import { RiResetLeftLine } from '@oxy.so/bloom/icons/RiResetLeftLine';
import { RiWallet3Line } from '@oxy.so/bloom/icons/RiWallet3Line';
import Button from '../../ui/Button';
import AppShell from '../app/AppShell';
import StepTransition from '../app/StepTransition';
import { satsToFair, shortIdentifier } from '../app/format';
import { useFairCoinCopy, useFairCoinHref, type FairCoinCopy } from '../copy';
import { useCopyToClipboard } from '../../../lib/useCopyToClipboard';
import {
  DepositApiError,
  type DepositIntentResponse,
  type DepositStatus,
  type DepositStatusResponse,
} from '../../../api/faircoin-deposit';
import {
  useFaircoinDepositIntent,
  useFaircoinDepositStatus,
} from '../../../hooks/use-faircoin-deposit';

type Copy = FairCoinCopy['deposit'];

const BASESCAN_TX = 'https://basescan.org/tx/';
/** The bridge's deposit IDs are 24-character hex document IDs. */
const DEPOSIT_ID = /^[0-9a-f]{24}$/;

const PRIMARY_ACTION_CLASS =
  '!min-h-14 w-full !rounded-full !bg-primary !text-primary-foreground !text-base !font-normal !shadow-none ![font-family:inherit] [&::before]:!hidden [&::after]:!bg-primary hover:[&::after]:!bg-primary/90 disabled:!bg-muted disabled:!text-muted-foreground disabled:[&::after]:!bg-muted';

/** The states a deposit passes through, in order; `FAILED` is a side exit. */
const PROGRESS: readonly Exclude<DepositStatus, 'FAILED'>[] = [
  'AWAITING',
  'DETECTED',
  'CONFIRMED',
  'MINTING',
  'MINTED',
];

type AddressCheck = 'empty' | 'invalid' | null;

/** What is wrong with the address, or `null`. Mixed-case addresses must carry a valid checksum. */
function checkBaseAddress(value: string): AddressCheck {
  const trimmed = value.trim();
  if (trimmed === '') return 'empty';
  return isAddress(trimmed) ? null : 'invalid';
}

function submissionMessage(error: unknown, copy: Copy): string {
  if (error instanceof DepositApiError) {
    if (error.status === 0) return copy.errorNetwork;
    if (error.status === 429) return copy.errorRateLimited;
    if (error.status === 400) return copy.errorRejected;
  }
  return copy.errorGeneric;
}

/** What the page knows of a deposit: the address the bridge issued, and more once it reports status. */
type KnownDeposit = Pick<DepositStatusResponse, 'id' | 'baseAddress' | 'fairAddress' | 'status'> &
  Partial<Pick<DepositStatusResponse, 'fairConfirmations' | 'amountSats' | 'baseMintTxHash'>>;

/** The bridge's status when it has answered, else the address it just issued for this ID. */
function currentDeposit(
  status: DepositStatusResponse | undefined,
  issued: DepositIntentResponse | undefined,
  id: string | null,
): KnownDeposit | null {
  if (status) return status;
  return issued && issued.id === id ? issued : null;
}

export default function DepositApp() {
  const { deposit: copy } = useFairCoinCopy();
  const href = useFairCoinHref();
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('intent');
  const depositId = requested && DEPOSIT_ID.test(requested) ? requested : null;

  const [address, setAddress] = useState('');
  const [touched, setTouched] = useState(false);
  const [direction, setDirection] = useState<1 | -1>(1);
  const intent = useFaircoinDepositIntent();
  const statusQuery = useFaircoinDepositStatus(depositId);

  const addressCheck = checkBaseAddress(address);
  const addressError =
    touched && addressCheck
      ? addressCheck === 'empty'
        ? copy.errorEmpty
        : copy.errorInvalid
      : null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (addressCheck || intent.isPending) return;
    intent.mutate(address.trim(), {
      onSuccess: (issued) => {
        setDirection(1);
        setSearchParams({ intent: issued.id }, { replace: true });
      },
    });
  }

  function startOver() {
    setDirection(-1);
    intent.reset();
    setAddress('');
    setTouched(false);
    setSearchParams({}, { replace: true });
  }

  const deposit = currentDeposit(statusQuery.data, intent.data, depositId);
  const unknownDeposit =
    depositId !== null &&
    !deposit &&
    statusQuery.error instanceof DepositApiError &&
    statusQuery.error.status >= 400 &&
    statusQuery.error.status < 500;
  const stage = depositId === null ? 'address' : 'deposit';

  return (
    <AppShell
      eyebrow={copy.eyebrow}
      title={copy.title}
      subtitle={copy.subtitle}
      steps={[
        { id: 'address', label: copy.stepAddress },
        { id: 'deposit', label: copy.stepDeposit },
      ]}
      currentStep={stage === 'address' ? 0 : 1}
      progressLabel={copy.progress}
      back={{ to: href('/bridge/'), label: copy.back }}
    >
      <StepTransition stepKey={stage} direction={direction}>
        {stage === 'address' ? (
          <AddressStep
            copy={copy}
            address={address}
            onAddress={setAddress}
            onBlur={() => setTouched(true)}
            error={addressError}
            pending={intent.isPending}
            submissionError={intent.isError ? submissionMessage(intent.error, copy) : null}
            onSubmit={submit}
          />
        ) : unknownDeposit ? (
          <NotFoundStep copy={copy} onStartOver={startOver} />
        ) : deposit ? (
          <DepositStep
            copy={copy}
            deposit={deposit}
            reconnecting={statusQuery.isError && statusQuery.failureCount > 2}
            onStartOver={startOver}
          />
        ) : (
          <p role="status" className="py-6 text-center text-sm text-muted-foreground">
            {copy.loading}
          </p>
        )}
      </StepTransition>
    </AppShell>
  );
}

// ── Step 1 — the Base address ────────────────────────────────────────────

interface AddressStepProps {
  copy: Copy;
  address: string;
  onAddress: (value: string) => void;
  onBlur: () => void;
  error: string | null;
  pending: boolean;
  submissionError: string | null;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

function AddressStep({
  copy,
  address,
  onAddress,
  onBlur,
  error,
  pending,
  submissionError,
  onSubmit,
}: AddressStepProps) {
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4" data-deposit-form>
      <div className="rounded-[16px] bg-background p-4 sm:p-5">
        <label htmlFor="deposit-base-address" className="text-sm text-muted-foreground">
          {copy.baseLabel}
        </label>
        <div
          className={[
            'mt-2.5 flex items-center gap-2 rounded-xl border bg-popover/60 px-3 py-2.5 transition-colors focus-within:border-primary',
            error ? 'border-error/60' : 'border-border',
          ].join(' ')}
        >
          <span aria-hidden="true" className="inline-flex shrink-0 text-muted-foreground">
            <RiWallet3Line width={16} height={16} fill="currentColor" />
          </span>
          <input
            id="deposit-base-address"
            type="text"
            dir="ltr"
            inputMode="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={copy.basePlaceholder}
            value={address}
            aria-invalid={error ? true : undefined}
            aria-describedby="deposit-base-help"
            onChange={(event) => onAddress(event.target.value)}
            onBlur={onBlur}
            className="min-w-0 w-full truncate bg-transparent font-mono text-body-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none"
          />
        </div>
        <div
          id="deposit-base-help"
          className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"
        >
          <span>{copy.baseHelp}</span>
          {error ? (
            <span role="alert" className="font-medium text-error-text">
              {error}
            </span>
          ) : null}
        </div>
      </div>

      <Button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        className={`group ${PRIMARY_ACTION_CLASS}`}
      >
        {pending ? (
          <>
            <span aria-hidden="true" className="inline-flex motion-safe:animate-spin">
              <RiLoader4Line width={16} height={16} fill="currentColor" />
            </span>
            {copy.submitting}
          </>
        ) : (
          <>
            {copy.submit}
            <span
              aria-hidden="true"
              className="inline-flex transition-transform group-hover:translate-x-0.5 rtl:rotate-180"
            >
              <RiArrowRightLine width={16} height={16} fill="currentColor" />
            </span>
          </>
        )}
      </Button>

      {submissionError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-error/40 bg-error-subtle px-3 py-2.5 text-xs text-error-text"
        >
          <span aria-hidden="true" className="inline-flex mt-0.5 shrink-0">
            <RiErrorWarningLine width={14} height={14} fill="currentColor" />
          </span>
          <span>{submissionError}</span>
        </div>
      ) : null}
    </form>
  );
}

// ── Step 2 — the deposit address and its status ──────────────────────────

function DepositStep({
  copy,
  deposit,
  reconnecting,
  onStartOver,
}: {
  copy: Copy;
  deposit: KnownDeposit;
  reconnecting: boolean;
  onStartOver: () => void;
}) {
  const { copied, copy: copyText } = useCopyToClipboard();
  const CopyIcon = copied ? RiCheckLine : RiFileCopyLine;
  return (
    <div className="flex flex-col gap-4" data-deposit-result>
      <div className="rounded-[16px] bg-background p-4 sm:p-5">
        <h2 className="text-sm font-normal !tracking-normal text-muted-foreground ![font-family:inherit]">
          {copy.depositTitle}
        </h2>
        <div className="mt-3 flex flex-col items-center gap-3">
          <div className="faircoin-editorial rounded-2xl bg-card p-3">
            <QRCodeSVG
              value={deposit.fairAddress}
              size={180}
              bgColor="var(--card)"
              fgColor="var(--foreground)"
              level="M"
              marginSize={0}
              className="h-[180px] w-[180px] sm:h-[220px] sm:w-[220px]"
              role="img"
              aria-label={copy.scan}
            />
          </div>
          <div className="w-full rounded-xl border border-border bg-popover/60 p-3">
            <div className="text-label-sm font-medium uppercase tracking-wider text-muted-foreground">
              {copy.depositAddress}
            </div>
            <div className="mt-1 flex items-center gap-2">
              <span
                dir="ltr"
                data-deposit-address
                className="flex-1 break-all font-mono text-xs text-foreground"
              >
                {deposit.fairAddress}
              </span>
              <button
                type="button"
                onClick={() => void copyText(deposit.fairAddress)}
                aria-label={copy.copyAddress}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors hover:bg-primary/20"
              >
                <CopyIcon aria-hidden width={14} height={14} fill="currentColor" />
              </button>
            </div>
          </div>
          <p
            data-deposit-minimum
            className="flex w-full items-start gap-1.5 text-xs leading-relaxed text-muted-foreground"
          >
            <span aria-hidden="true" className="mt-0.5 inline-flex shrink-0">
              <RiInformationLine width={14} height={14} fill="currentColor" />
            </span>
            <span>
              {copy.minimum} {copy.onlyFair}
            </span>
          </p>
        </div>
      </div>

      <div className="rounded-[16px] bg-background p-4 sm:p-5" aria-live="polite">
        <div className="text-sm text-muted-foreground">{copy.statusTitle}</div>
        <div className="mt-3.5">
          <StatusList copy={copy} deposit={deposit} />
        </div>
      </div>

      <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-background/40 p-3.5 text-xs">
        <div className="flex items-center justify-between gap-3 text-muted-foreground">
          <span>{copy.mintsTo}</span>
          <span dir="ltr" className="font-mono text-foreground/80">
            {shortIdentifier(deposit.baseAddress)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 text-muted-foreground">
          <span>{copy.depositId}</span>
          <span dir="ltr" className="font-mono text-foreground/80">
            {shortIdentifier(deposit.id)}
          </span>
        </div>
        <p className="text-muted-foreground">{copy.saveLink}</p>
      </div>

      <button
        type="button"
        onClick={onStartOver}
        className="flex h-10 items-center justify-center gap-2 rounded-full border border-border bg-popover/40 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
      >
        <RiResetLeftLine aria-hidden width={16} height={16} fill="currentColor" />
        {copy.startOver}
      </button>

      {reconnecting ? (
        <p className="text-center text-xs text-muted-foreground">
          <span aria-hidden="true" className="inline-flex mr-1 motion-safe:animate-spin">
            <RiLoader4Line width={12} height={12} fill="currentColor" />
          </span>
          {copy.reconnecting}
        </p>
      ) : null}
    </div>
  );
}

const LABELS: Record<DepositStatus, { title: keyof Copy; hint: keyof Copy }> = {
  AWAITING: { title: 'awaiting', hint: 'awaitingHint' },
  DETECTED: { title: 'detected', hint: 'detectedHint' },
  CONFIRMED: { title: 'confirmed', hint: 'confirmedHint' },
  MINTING: { title: 'minting', hint: 'mintingHint' },
  MINTED: { title: 'minted', hint: 'mintedHint' },
  FAILED: { title: 'failed', hint: 'failedHint' },
};

function StatusList({ copy, deposit }: { copy: Copy; deposit: KnownDeposit }) {
  const failed = deposit.status === 'FAILED';
  const current = PROGRESS.indexOf(deposit.status as (typeof PROGRESS)[number]);
  const label = LABELS[deposit.status];
  const received =
    deposit.amountSats && deposit.amountSats !== '0' ? satsToFair(deposit.amountSats) : null;
  const mintTx = deposit.baseMintTxHash ? `${BASESCAN_TX}${deposit.baseMintTxHash}` : null;

  return (
    <div className="flex flex-col gap-3">
      <p data-deposit-status={deposit.status} className="text-sm font-medium text-foreground">
        {copy[label.title]}
      </p>
      <p className="text-xs text-muted-foreground">
        {deposit.status === 'DETECTED' && deposit.fairConfirmations !== undefined
          ? `${copy[label.hint]} ${copy.confirmations.replace('{count}', String(deposit.fairConfirmations))}`
          : copy[label.hint]}
      </p>
      {failed ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-error/40 bg-error-subtle px-3 py-2.5 text-xs text-error-text"
        >
          <span aria-hidden="true" className="inline-flex mt-0.5 shrink-0">
            <RiErrorWarningLine width={14} height={14} fill="currentColor" />
          </span>
          <span>{copy.failedHint}</span>
        </div>
      ) : (
        <ol className="flex flex-col gap-2">
          {PROGRESS.map((step, index) => {
            const done = index < current || deposit.status === 'MINTED';
            const active = index === current && deposit.status !== 'MINTED';
            return (
              <li
                key={step}
                aria-current={active ? 'step' : undefined}
                className={[
                  'flex items-center gap-2.5 text-xs',
                  done || active ? 'text-foreground' : 'text-muted-foreground/70',
                ].join(' ')}
              >
                <span
                  aria-hidden="true"
                  className={[
                    'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                    done
                      ? 'border-primary bg-primary text-primary-foreground'
                      : active
                        ? 'border-primary bg-primary/15 text-primary'
                        : 'border-border',
                  ].join(' ')}
                >
                  {done ? <RiCheckLine width={12} height={12} fill="currentColor" /> : null}
                </span>
                {copy[LABELS[step].title]}
              </li>
            );
          })}
        </ol>
      )}
      {received ? (
        <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>{copy.received}</span>
          <span className="font-medium text-foreground">{received} FAIR</span>
        </div>
      ) : null}
      {mintTx ? (
        <a
          href={mintTx}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-3 rounded-full border border-border bg-background/60 px-3.5 py-2.5 text-sm transition-colors hover:border-primary/50 hover:bg-background"
        >
          <span className="text-foreground">{copy.mintTransaction}</span>
          <RiExternalLinkLine aria-hidden width={12} height={12} fill="currentColor" />
        </a>
      ) : null}
    </div>
  );
}

function NotFoundStep({ copy, onStartOver }: { copy: Copy; onStartOver: () => void }) {
  return (
    <div className="flex flex-col gap-5">
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-2xl border border-error/40 bg-error-subtle p-3.5 text-sm text-error-text"
      >
        <span aria-hidden="true" className="inline-flex mt-0.5 shrink-0">
          <RiErrorWarningLine width={20} height={20} fill="currentColor" />
        </span>
        <span>{copy.notFound}</span>
      </div>
      <Button type="button" onClick={onStartOver} className={PRIMARY_ACTION_CLASS}>
        <RiResetLeftLine aria-hidden width={16} height={16} fill="currentColor" />
        {copy.startOver}
      </Button>
    </div>
  );
}
