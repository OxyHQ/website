/**
 * The trade in progress, saved in this browser so an interruption never strands funds.
 *
 * A purchase is two signed steps with a gap between them: the swap delivers a
 * Base token to the reader's wallet, and a second signature sends it on to their
 * FairCoin address. A closed tab, a lost connection or a rejected prompt in that gap leaves
 * the value in the reader's own wallet. This record is what lets the screen offer
 * "Finish FAIR delivery" next time, and what a sale resumes from.
 */
import { type Address, type Hex, getAddress, isHex } from 'viem';
import type { PayCurrency } from './config';

export const PENDING_STORAGE_KEY = 'faircoin:trade:pending:v1';

/** A purchase, or a return of FAIR the bridge minted for a sale that could not swap. */
export interface PendingDelivery {
  kind: 'buy' | 'return';
  owner: Address;
  /** Where the reader's FAIR is delivered. */
  fairAddress: string;
  currency: PayCurrency | null;
  /** The Base token balance before the swap, so the amount received survives a lost receipt. */
  balanceBeforeWei: string;
  swapTxHash: Hex | null;
  /** The amount the swap delivered, once known. */
  receivedWei: string | null;
  burnTxHash: Hex | null;
  updatedAt: number;
}

export interface PendingSale {
  kind: 'sell';
  owner: Address;
  currency: PayCurrency;
  depositId: string;
  /** The FairCoin address the reader was asked to send FAIR to. */
  depositAddress: string;
  /** What the reader said they would send, in satoshis. */
  amountSats: string;
  /** What the bridge minted to the reader's wallet, once it has. */
  mintedWei: string | null;
  updatedAt: number;
}

export type PendingTrade = PendingDelivery | PendingSale;

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function browserStore(): KeyValueStore | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

const isString = (value: unknown): value is string => typeof value === 'string';
const isWeiString = (value: unknown): value is string => isString(value) && /^\d+$/.test(value);
const isCurrency = (value: unknown): value is PayCurrency => value === 'USDC' || value === 'ETH';
const isTxHash = (value: unknown): value is Hex =>
  isString(value) && isHex(value) && value.length === 66;

function asAddress(value: unknown): Address | null {
  if (!isString(value)) return null;
  try {
    return getAddress(value);
  } catch {
    return null;
  }
}

/** Reads a saved record, dropping anything that is not exactly the shape this code wrote. */
export function parsePending(text: string | null): PendingTrade | null {
  if (!text) return null;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const record = data as Record<string, unknown>;
  const owner = asAddress(record.owner);
  if (!owner) return null;
  const updatedAt = typeof record.updatedAt === 'number' ? record.updatedAt : 0;

  if (record.kind === 'buy' || record.kind === 'return') {
    if (!isString(record.fairAddress) || !isWeiString(record.balanceBeforeWei)) return null;
    return {
      kind: record.kind,
      owner,
      fairAddress: record.fairAddress,
      currency: isCurrency(record.currency) ? record.currency : null,
      balanceBeforeWei: record.balanceBeforeWei,
      swapTxHash: isTxHash(record.swapTxHash) ? record.swapTxHash : null,
      receivedWei: isWeiString(record.receivedWei) ? record.receivedWei : null,
      burnTxHash: isTxHash(record.burnTxHash) ? record.burnTxHash : null,
      updatedAt,
    };
  }
  if (record.kind === 'sell') {
    if (
      !isCurrency(record.currency) ||
      !isString(record.depositId) ||
      !isString(record.depositAddress) ||
      !isWeiString(record.amountSats)
    ) {
      return null;
    }
    return {
      kind: 'sell',
      owner,
      currency: record.currency,
      depositId: record.depositId,
      depositAddress: record.depositAddress,
      amountSats: record.amountSats,
      mintedWei: isWeiString(record.mintedWei) ? record.mintedWei : null,
      updatedAt,
    };
  }
  return null;
}

export function loadPending(store: KeyValueStore | null = browserStore()): PendingTrade | null {
  try {
    return parsePending(store?.getItem(PENDING_STORAGE_KEY) ?? null);
  } catch {
    return null;
  }
}

export function savePending(
  trade: PendingTrade,
  store: KeyValueStore | null = browserStore(),
): void {
  try {
    store?.setItem(PENDING_STORAGE_KEY, JSON.stringify({ ...trade, updatedAt: Date.now() }));
  } catch {
    // Storage can be full or blocked; the trade still runs, it just cannot be resumed.
  }
}

export function clearPending(store: KeyValueStore | null = browserStore()): void {
  try {
    store?.removeItem(PENDING_STORAGE_KEY);
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}

/**
 * How much of the reader's Base-token balance still has to go to their FairCoin
 * address. Uses the amount the swap reported; without it, the balance gained since
 * the swap started. Never more than the wallet holds, and `0n` once it is burned.
 */
export function deliverableWei(pending: PendingDelivery, balanceWei: bigint): bigint {
  if (pending.burnTxHash) return 0n;
  const expected =
    pending.receivedWei !== null
      ? BigInt(pending.receivedWei)
      : balanceWei > BigInt(pending.balanceBeforeWei)
        ? balanceWei - BigInt(pending.balanceBeforeWei)
        : 0n;
  return expected < balanceWei ? expected : balanceWei;
}

/** Which of a saved purchase's steps is next. */
export type DeliveryStage = 'swap' | 'burn' | 'arrive';

export function deliveryStage(pending: PendingDelivery, balanceWei: bigint | null): DeliveryStage {
  if (pending.burnTxHash) return 'arrive';
  if (pending.kind === 'return' || pending.receivedWei !== null) return 'burn';
  // A swap may have been signed without its hash being saved: the balance is the witness.
  const grew = balanceWei !== null && balanceWei > BigInt(pending.balanceBeforeWei);
  return grew ? 'burn' : 'swap';
}
