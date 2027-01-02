import { useState } from 'react';
import { RiArrowDownLine } from '@oxy.so/bloom/icons/RiArrowDownLine';
import { RiWallet3Line } from '@oxy.so/bloom/icons/RiWallet3Line';
import type { Address } from 'viem';
import type { SwapLiquidity } from '../../../api/faircoin-swap';
import { useDebounced, useFairAddressCheck, useSwapQuote } from '../../../hooks/use-faircoin-swap';
import { FAIRWALLET_WEB_URL } from '../../../lib/faircoin-links';
import {
  formatFair,
  normalizeDecimalInput,
  parseAmount,
  weiToSats,
} from '../../../lib/swap/amounts';
import {
  CURRENCY_DECIMALS,
  DEFAULT_SLIPPAGE_BPS,
  type PayCurrency,
} from '../../../lib/swap/config';
import { looksLikeFairAddress } from '../../../lib/swap/fair-address';
import { type Gate, buyGate, checkSellAmount, sellGate } from '../../../lib/swap/gating';
import { useFairCoinCopy } from '../copy';
import { fill, formatPayout } from './format';
import { AmountField, CurrencyPicker, Notice, Panel, PrimaryButton, Spinner } from './parts';
import type { useBuyDraft, useSellDraft } from './useDrafts';
import type { StartFailure } from './useTradeRunner';

interface FormProps {
  owner: Address | undefined;
  liquidity: SwapLiquidity | undefined;
  /** The bridge has not answered yet. */
  liquidityPending: boolean;
  startFailure: StartFailure | null;
  /** Ask the reader to pick a wallet. */
  onConnect: () => void;
}

const label = 'text-sm text-muted-foreground';

function Direction() {
  return (
    <div className="relative -my-3 flex justify-center" aria-hidden="true">
      <div className="flex size-8 items-center justify-center rounded-full border border-border bg-popover text-muted-foreground shadow-sm">
        <RiArrowDownLine width={14} height={14} fill="currentColor" />
      </div>
    </div>
  );
}

function UnavailableNotice({
  gate,
  pending,
  title,
  body,
}: {
  gate: Gate;
  pending: boolean;
  title: string;
  body: string;
}) {
  const { trade } = useFairCoinCopy();
  if (gate.open) return null;
  if (pending) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner size={14} />
        {trade.checkingAvailability}
      </p>
    );
  }
  return (
    <Notice tone="warning" title={title} role="status">
      {body}
    </Notice>
  );
}

function startFailureText(
  failure: StartFailure | null,
  trade: ReturnType<typeof useFairCoinCopy>['trade'],
  sell: boolean,
): string | null {
  if (!failure) return null;
  if (failure === 'unavailable')
    return sell ? trade.sellUnavailableTitle : trade.buyUnavailableTitle;
  if (failure === 'start_failed') return trade.sellStartFailed;
  if (failure === 'rejected') return trade.errRejected;
  if (failure === 'insufficient_funds') return trade.errFunds;
  if (failure === 'reverted') return trade.errReverted;
  if (failure === 'wrong_account') return trade.errAccount;
  return trade.errUnknown;
}

export function BuyForm({
  draft,
  owner,
  liquidity,
  liquidityPending,
  startFailure,
  onConnect,
  onSubmit,
}: FormProps & {
  draft: ReturnType<typeof useBuyDraft>;
  onSubmit: (input: { fairAddress: string; currency: PayCurrency; amountIn: string }) => void;
}) {
  const { trade } = useFairCoinCopy();
  const { amount, setAmount, currency, setCurrency, address, setAddress } = draft;
  const [touched, setTouched] = useState(false);

  const gate = buyGate(liquidity);
  const amountIn = normalizeDecimalInput(amount);
  const amountRaw = amountIn === null ? null : parseAmount(amountIn, CURRENCY_DECIMALS[currency]);
  const amountOk = amountRaw !== null && amountRaw > 0n;
  const settled = useDebounced(amountIn, 400);

  const quote = useSwapQuote(
    gate.open && amountOk && settled === amountIn && amountIn
      ? { direction: 'buy', currency, amountIn, slippageBps: DEFAULT_SLIPPAGE_BPS }
      : null,
  );
  const quoted = quote.data?.available ? quote.data : null;
  const fairSats = quoted ? (quoted.amountOutFairSats ?? weiToSats(quoted.amountOutRaw)) : null;
  const overMax = fairSats !== null && gate.open && fairSats > gate.maxSats;
  const gettingPrice =
    gate.open && amountOk && (settled !== amountIn || quote.isFetching) && !quote.data;

  const text = address.trim();
  const shapeOk = looksLikeFairAddress(text);
  const check = useFairAddressCheck(text);
  const addressState =
    text.length === 0
      ? 'empty'
      : !shapeOk
        ? 'shape'
        : check.isPending
          ? 'checking'
          : check.isError
            ? 'unchecked'
            : check.data
              ? 'valid'
              : 'rejected';
  const addressMessage =
    addressState === 'shape' && touched
      ? trade.addressInvalid
      : addressState === 'checking'
        ? trade.addressChecking
        : addressState === 'rejected'
          ? trade.addressRejected
          : addressState === 'unchecked'
            ? trade.addressUnchecked
            : null;

  const quoteMessage =
    quote.data && !quote.data.available
      ? quote.data.reason === 'below_minimum'
        ? trade.quoteTooSmall
        : quote.data.reason === 'paused'
          ? trade.buyUnavailableTitle
          : trade.quoteTooMuch
      : quote.isError
        ? trade.quoteFailed
        : overMax && gate.open
          ? fill(trade.buyMax, { max: formatFair(gate.maxSats) })
          : null;

  const ready = gate.open && amountOk && quoted !== null && !overMax && addressState === 'valid';
  const failureText = startFailureText(startFailure, trade, false);

  return (
    <form
      className="flex flex-col gap-5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setTouched(true);
        if (!owner) return onConnect();
        if (ready && amountIn) onSubmit({ fairAddress: text, currency, amountIn });
      }}
    >
      <UnavailableNotice
        gate={gate}
        pending={liquidityPending}
        title={trade.buyUnavailableTitle}
        body={trade.buyUnavailableBody}
      />

      <Panel>
        <label htmlFor="buy-amount" className={label}>
          {trade.youPay}
        </label>
        <div className="mt-2.5">
          <AmountField
            id="buy-amount"
            label={trade.payAmount}
            value={amount}
            onChange={setAmount}
            unit={currency}
            disabled={!gate.open}
            invalid={amount.trim().length > 0 && !amountOk}
            unitPicker={
              <CurrencyPicker label={trade.payWith} value={currency} onChange={setCurrency} />
            }
          />
        </div>
        {amount.trim().length > 0 && !amountOk ? (
          <p className="mt-2 text-xs font-medium text-error-text">{trade.amountInvalid}</p>
        ) : null}
      </Panel>

      <Direction />

      <Panel>
        <p className={label}>{trade.youGet}</p>
        <div className="mt-2.5" aria-live="polite" aria-busy={gettingPrice}>
          <AmountField
            id="buy-receive"
            label={trade.youGet}
            value={fairSats !== null && !overMax ? formatAmountShort(fairSats) : ''}
            unit="FAIR"
            readOnly
          />
        </div>
        {gettingPrice ? (
          <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <Spinner size={12} />
            {trade.gettingPrice}
          </p>
        ) : quoteMessage ? (
          <p className="mt-2 text-xs font-medium text-error-text">{quoteMessage}</p>
        ) : null}
      </Panel>

      <Panel>
        <label htmlFor="buy-address" className={label}>
          {trade.sendTo}
        </label>
        <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-border bg-popover/60 px-3 py-2.5 transition-colors focus-within:border-primary">
          <span aria-hidden="true" className="inline-flex shrink-0 text-muted-foreground">
            <RiWallet3Line width={16} height={16} fill="currentColor" />
          </span>
          <input
            id="buy-address"
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder={trade.addressPlaceholder}
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            onBlur={() => setTouched(true)}
            aria-invalid={addressState === 'shape' || addressState === 'rejected' || undefined}
            className="min-w-0 w-full truncate bg-transparent font-mono text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none"
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            {trade.noWallet}{' '}
            <a
              href={FAIRWALLET_WEB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground underline-offset-4 hover:underline"
            >
              {trade.getWallet}
            </a>
          </span>
          {addressMessage ? (
            <span
              role="status"
              className={`text-right ${addressState === 'checking' ? '' : 'font-medium text-error-text'}`}
            >
              {addressMessage}
            </span>
          ) : null}
        </div>
      </Panel>

      {failureText ? <Notice tone="error">{failureText}</Notice> : null}

      <PrimaryButton type="submit" disabled={!gate.open || (owner !== undefined && !ready)}>
        {owner ? trade.buy : trade.connect}
      </PrimaryButton>
      <p className="-mt-2 text-center text-xs text-muted-foreground">{trade.feeNote}</p>
    </form>
  );
}

function formatAmountShort(sats: bigint): string {
  // Four places are enough to read a price; the delivery uses the exact amount.
  const [whole = '0', fraction = ''] = formatFair(sats).split('.');
  const kept = fraction.slice(0, 4).replace(/0+$/, '');
  return kept ? `${whole}.${kept}` : whole;
}

export function SellForm({
  draft,
  owner,
  liquidity,
  liquidityPending,
  startFailure,
  onConnect,
  onSubmit,
}: FormProps & {
  draft: ReturnType<typeof useSellDraft>;
  onSubmit: (input: { currency: PayCurrency; amountSats: bigint }) => void;
}) {
  const { trade } = useFairCoinCopy();
  const { amount, setAmount, currency, setCurrency } = draft;

  const gate = sellGate(liquidity);
  const check = checkSellAmount(amount, gate);
  const amountIn = normalizeDecimalInput(amount);
  const settled = useDebounced(amountIn, 400);

  const quote = useSwapQuote(
    gate.open && check.ok && settled === amountIn && amountIn
      ? { direction: 'sell', currency, amountIn, slippageBps: DEFAULT_SLIPPAGE_BPS }
      : null,
  );
  const quoted = quote.data?.available ? quote.data : null;
  const gettingPrice =
    gate.open && check.ok && (settled !== amountIn || quote.isFetching) && !quote.data;

  const amountMessage =
    amount.trim().length === 0 || check.ok
      ? null
      : check.reason === 'below_min'
        ? fill(trade.sellBelowMin, {
            min: formatFair(
              gate.open ? gate.minSats : (liquidity?.minDepositFairSats ?? 1_000_000_000n),
            ),
          })
        : check.reason === 'above_max' && gate.open
          ? fill(trade.sellAboveMax, { max: formatFair(gate.maxSats) })
          : trade.amountInvalid;
  const quoteMessage =
    quote.data && !quote.data.available
      ? quote.data.reason === 'below_minimum'
        ? trade.quoteTooSmall
        : quote.data.reason === 'paused'
          ? trade.sellUnavailableTitle
          : trade.quoteTooMuch
      : quote.isError
        ? trade.quoteFailed
        : null;

  const ready = gate.open && check.ok && quoted !== null;
  const failureText = startFailureText(startFailure, trade, true);

  return (
    <form
      className="flex flex-col gap-5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!owner) return onConnect();
        if (ready && check.ok) onSubmit({ currency, amountSats: check.sats });
      }}
    >
      <UnavailableNotice
        gate={gate}
        pending={liquidityPending}
        title={trade.sellUnavailableTitle}
        body={trade.sellUnavailableBody}
      />

      <Panel>
        <label htmlFor="sell-amount" className={label}>
          {trade.youSell}
        </label>
        <div className="mt-2.5">
          <AmountField
            id="sell-amount"
            label={trade.sellAmount}
            value={amount}
            onChange={setAmount}
            unit="FAIR"
            disabled={!gate.open}
            invalid={amountMessage !== null}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            {gate.open
              ? `${fill(trade.minimum, { min: formatFair(gate.minSats) })} · ${fill(trade.maximum, { max: formatFair(gate.maxSats) })}`
              : ''}
          </span>
          {amountMessage ? (
            <span role="status" className="font-medium text-error-text">
              {amountMessage}
            </span>
          ) : null}
        </div>
      </Panel>

      <Direction />

      <Panel>
        <p className={label}>{trade.youReceive}</p>
        <div className="mt-2.5" aria-live="polite" aria-busy={gettingPrice}>
          <AmountField
            id="sell-receive"
            label={trade.youReceive}
            value={quoted ? formatPayout(quoted.amountOutRaw, currency) : ''}
            unit={currency}
            readOnly
            unitPicker={
              <CurrencyPicker label={trade.receiveIn} value={currency} onChange={setCurrency} />
            }
          />
        </div>
        {gettingPrice ? (
          <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <Spinner size={12} />
            {trade.gettingPrice}
          </p>
        ) : quoteMessage ? (
          <p className="mt-2 text-xs font-medium text-error-text">{quoteMessage}</p>
        ) : null}
      </Panel>

      {failureText ? <Notice tone="error">{failureText}</Notice> : null}

      <PrimaryButton type="submit" disabled={!gate.open || (owner !== undefined && !ready)}>
        {owner ? trade.sell : trade.connect}
      </PrimaryButton>
      <p className="-mt-2 text-center text-xs text-muted-foreground">{trade.feeNote}</p>
    </form>
  );
}
