/**
 * The trade in progress: what the reader has signed, what is left, and the
 * actions that ask their wallet for the next signature.
 *
 * Every wallet prompt starts from one of these actions, and each of them records
 * its progress in `lib/swap/pending` first, so a closed tab never strands funds.
 */
import { useCallback, useState } from 'react';
import type { Address } from 'viem';
import { useConfig } from 'wagmi';
import { createDepositIntent, fetchLiquidity, fetchQuote } from '../../../api/faircoin-swap';
import { formatFair, minimumOut, weiToSats } from '../../../lib/swap/amounts';
import { type PayCurrency, DEFAULT_SLIPPAGE_BPS } from '../../../lib/swap/config';
import { TradeError, type TradeFailure, classifyError } from '../../../lib/swap/errors';
import {
  type StepHooks,
  deliver,
  executeBuy,
  executeSellSwap,
  resolvePending,
} from '../../../lib/swap/executor';
import { mayRequestDepositAddress } from '../../../lib/swap/gating';
import {
  type PendingDelivery,
  type PendingSale,
  type PendingTrade,
  clearPending,
  deliveryStage,
  loadPending,
  savePending,
} from '../../../lib/swap/pending';
import type { StepId } from '../../../lib/swap/progress';
import { createWagmiPort } from '../../../lib/swap/wagmi-port';

export interface DeliveryRun {
  kind: 'buy' | 'return';
  owner: Address;
  fairAddress: string;
  currency: PayCurrency | null;
  /** The saved record; `null` until the swap has been signed. */
  pending: PendingDelivery | null;
  phase: StepId | 'done';
  busy: boolean;
  failure: TradeFailure | null;
}

export interface SaleRun {
  kind: 'sell';
  owner: Address;
  currency: PayCurrency;
  amountSats: bigint;
  depositId: string;
  depositAddress: string;
  /** What the bridge minted to the reader; `null` until it has. */
  mintedWei: bigint | null;
  phase: 'deposit' | 'swap' | 'stuck' | 'sold';
  busy: boolean;
  failure: TradeFailure | null;
  /** About what the reader received, as text, once sold. */
  payout: string | null;
}

export type Run = DeliveryRun | SaleRun;

function deliveryFromPending(pending: PendingDelivery): DeliveryRun {
  const stage = deliveryStage(pending, null);
  return {
    kind: pending.kind,
    owner: pending.owner,
    fairAddress: pending.fairAddress,
    currency: pending.currency,
    pending,
    phase: stage === 'arrive' ? 'arrive' : stage === 'burn' ? 'send' : 'swap',
    busy: false,
    failure: null,
  };
}

function saleFromPending(pending: PendingSale): SaleRun {
  return {
    kind: 'sell',
    owner: pending.owner,
    currency: pending.currency,
    amountSats: BigInt(pending.amountSats),
    depositId: pending.depositId,
    depositAddress: pending.depositAddress,
    mintedWei: pending.mintedWei === null ? null : BigInt(pending.mintedWei),
    phase: pending.mintedWei === null ? 'deposit' : 'stuck',
    busy: false,
    failure: null,
    payout: null,
  };
}

export function runFromPending(pending: PendingTrade | null): Run | null {
  if (!pending) return null;
  return pending.kind === 'sell' ? saleFromPending(pending) : deliveryFromPending(pending);
}

export interface BuyInput {
  owner: Address;
  fairAddress: string;
  currency: PayCurrency;
  /** Decimal text in the paid token. */
  amountIn: string;
}

export interface SellInput {
  owner: Address;
  currency: PayCurrency;
  amountSats: bigint;
}

export type StartFailure = TradeFailure | 'start_failed';

export function useTradeRunner() {
  const config = useConfig();
  const [run, setRun] = useState<Run | null>(() => runFromPending(loadPending()));
  /** Why the last attempt stopped before anything was spent. */
  const [failure, setFailure] = useState<StartFailure | null>(null);

  const patchDelivery = useCallback((patch: Partial<DeliveryRun>) => {
    setRun((current) => (current && current.kind !== 'sell' ? { ...current, ...patch } : current));
  }, []);
  const patchSale = useCallback((patch: Partial<SaleRun>) => {
    setRun((current) => (current?.kind === 'sell' ? { ...current, ...patch } : current));
  }, []);

  const deliveryHooks = useCallback(
    (): StepHooks => ({
      onStep: (step) => patchDelivery({ phase: step === 'burn' ? 'send' : step }),
      onPending: (pending) => patchDelivery({ pending }),
    }),
    [patchDelivery],
  );

  /** The second signature, and everything after it, for a swap that has been signed. */
  const finishDelivery = useCallback(
    async (pending: PendingDelivery) => {
      const port = createWagmiPort(config, pending.owner);
      patchDelivery({ busy: true, failure: null });
      try {
        const resolved = await resolvePending(port, pending, deliveryHooks());
        patchDelivery({ pending: resolved, phase: 'send' });
        const sent = await deliver(port, resolved, deliveryHooks());
        patchDelivery({ pending: sent, phase: 'arrive', busy: false });
      } catch (error) {
        const reason = classifyError(error);
        // A reverted swap or an empty wallet leaves nothing to finish.
        if (pending.kind === 'buy' && pending.receivedWei === null && reason === 'reverted') {
          clearPending();
          setRun(null);
        }
        patchDelivery({ busy: false, failure: reason });
      }
    },
    [config, deliveryHooks, patchDelivery],
  );

  const startBuy = useCallback(
    async (input: BuyInput) => {
      setFailure(null);
      const quote = await fetchQuote({
        direction: 'buy',
        currency: input.currency,
        amountIn: input.amountIn,
        slippageBps: DEFAULT_SLIPPAGE_BPS,
      }).catch(() => null);
      if (!quote?.available) {
        setFailure('unavailable');
        return;
      }
      const base: DeliveryRun = {
        kind: 'buy',
        owner: input.owner,
        fairAddress: input.fairAddress,
        currency: input.currency,
        pending: null,
        phase: input.currency === 'USDC' ? 'approve' : 'swap',
        busy: true,
        failure: null,
      };
      setRun(base);
      try {
        const port = createWagmiPort(config, input.owner);
        const pending = await executeBuy(
          port,
          {
            owner: input.owner,
            fairAddress: input.fairAddress,
            currency: input.currency,
            amountInRaw: quote.amountInRaw,
            amountOutMinimumRaw: minimumOut(quote.amountOutRaw),
          },
          deliveryHooks(),
        );
        patchDelivery({ pending, phase: 'send' });
        const sent = await deliver(port, pending, deliveryHooks());
        patchDelivery({ pending: sent, phase: 'arrive', busy: false });
      } catch (error) {
        const reason = classifyError(error);
        const saved = loadPending();
        if (saved && saved.kind !== 'sell' && saved.receivedWei !== null) {
          // The purchase is done; only the delivery is left, and it can be finished.
          patchDelivery({ pending: saved, phase: 'send', busy: false, failure: reason });
        } else {
          setRun(null);
          setFailure(reason);
        }
      }
    },
    [config, deliveryHooks, patchDelivery],
  );

  /** The reader's "Finish FAIR delivery". */
  const resumeDelivery = useCallback(
    (pending: PendingDelivery) => {
      setRun(deliveryFromPending(pending));
      return finishDelivery(pending);
    },
    [finishDelivery],
  );

  const startSell = useCallback(async (input: SellInput) => {
    setFailure(null);
    // A deposit address invites real FAIR. Ask the bridge again, right now, whether it
    // can pay for it, instead of trusting the last reading the screen rendered from.
    const liquidity = await fetchLiquidity().catch(() => null);
    if (!mayRequestDepositAddress(liquidity, input.amountSats)) {
      setFailure('unavailable');
      return;
    }
    try {
      const intent = await createDepositIntent(input.owner);
      const sale: PendingSale = {
        kind: 'sell',
        owner: input.owner,
        currency: input.currency,
        depositId: intent.id,
        depositAddress: intent.fairAddress,
        amountSats: input.amountSats.toString(),
        mintedWei: null,
        updatedAt: Date.now(),
      };
      savePending(sale);
      setRun(saleFromPending(sale));
    } catch {
      setFailure('start_failed');
    }
  }, []);

  /** The deposit was minted: sell it, or land in `stuck` with the FAIR safe in the wallet. */
  const sellMinted = useCallback(
    async (sale: SaleRun, mintedWei: bigint) => {
      const saved = loadPending();
      if (saved?.kind === 'sell' && saved.mintedWei === null) {
        savePending({ ...saved, mintedWei: mintedWei.toString() });
      }
      patchSale({ mintedWei, phase: 'swap', busy: true, failure: null });
      try {
        const quote = await fetchQuote({
          direction: 'sell',
          currency: sale.currency,
          amountIn: formatFair(weiToSats(mintedWei)),
          slippageBps: DEFAULT_SLIPPAGE_BPS,
        });
        if (!quote.available) throw new TradeError('unavailable');
        await executeSellSwap(
          createWagmiPort(config, sale.owner),
          {
            owner: sale.owner,
            currency: sale.currency,
            amountInWei: mintedWei,
            amountOutMinimumRaw: minimumOut(quote.amountOutRaw),
          },
          {},
        );
        clearPending();
        patchSale({
          phase: 'sold',
          busy: false,
          payout: quote.amountOutRaw.toString(),
        });
      } catch (error) {
        const reason = classifyError(error);
        if (reason === 'nothing_to_deliver') {
          // The wallet no longer holds what was minted: an earlier visit already sold it.
          clearPending();
          patchSale({ phase: 'sold', busy: false, payout: null });
        } else {
          patchSale({ phase: 'stuck', busy: false, failure: reason });
        }
      }
    },
    [config, patchSale],
  );

  /** Sends the minted FAIR back to the reader's own FairCoin address, one for one. */
  const returnFair = useCallback(
    (sale: SaleRun, fairAddress: string) => {
      if (sale.mintedWei === null) return Promise.resolve();
      const pending: PendingDelivery = {
        kind: 'return',
        owner: sale.owner,
        fairAddress,
        currency: null,
        balanceBeforeWei: '0',
        swapTxHash: null,
        receivedWei: sale.mintedWei.toString(),
        burnTxHash: null,
        updatedAt: Date.now(),
      };
      savePending(pending);
      setRun(deliveryFromPending(pending));
      return finishDelivery(pending);
    },
    [finishDelivery],
  );

  /**
   * Sends FAIR that is already in the reader's wallet to their FairCoin address,
   * for a holder who never used this screen. The same signed delivery as a purchase.
   */
  const receiveFair = useCallback(
    (owner: Address, fairAddress: string, amountWei: bigint) => {
      const pending: PendingDelivery = {
        kind: 'return',
        owner,
        fairAddress,
        currency: null,
        balanceBeforeWei: '0',
        swapTxHash: null,
        receivedWei: amountWei.toString(),
        burnTxHash: null,
        updatedAt: Date.now(),
      };
      savePending(pending);
      setRun(deliveryFromPending(pending));
      return finishDelivery(pending);
    },
    [finishDelivery],
  );

  /** Forget a finished (or abandoned) trade and return to the form. */
  const reset = useCallback(() => {
    clearPending();
    setRun(null);
    setFailure(null);
  }, []);

  return {
    run,
    failure,
    dismissFailure: () => setFailure(null),
    startBuy,
    resumeDelivery,
    finishDelivery,
    startSell,
    sellMinted,
    returnFair,
    receiveFair,
    reset,
  };
}
