/**
 * What the screen allows, decided from the bridge's own `/api/swap/liquidity`.
 *
 * Selling is the dangerous direction: a FairCoin deposit address, once shown,
 * invites real FAIR. So an unreachable bridge, a paused one, an unknown
 * deployment or an empty pool all read as "not available", and nothing here
 * ever defaults to open.
 */
import type { SwapLiquidity } from '../../api/faircoin-swap';
import { FALLBACK_MIN_DEPOSIT_SATS } from './config';
import { parseFair } from './amounts';

export type Gate =
  | { open: false; reason: 'unreachable' | 'paused' | 'unavailable' }
  | { open: true; minSats: bigint; maxSats: bigint };

function closedReason(liquidity: SwapLiquidity | null | undefined): Gate | null {
  if (!liquidity) return { open: false, reason: 'unreachable' };
  if (liquidity.paused) return { open: false, reason: 'paused' };
  return null;
}

export function sellGate(liquidity: SwapLiquidity | null | undefined): Gate {
  const closed = closedReason(liquidity);
  if (closed) return closed;
  if (!liquidity?.sellAvailable || liquidity.maxSellFairSats < liquidity.minDepositFairSats) {
    return { open: false, reason: 'unavailable' };
  }
  return { open: true, minSats: liquidity.minDepositFairSats, maxSats: liquidity.maxSellFairSats };
}

export function buyGate(liquidity: SwapLiquidity | null | undefined): Gate {
  const closed = closedReason(liquidity);
  if (closed) return closed;
  if (!liquidity?.buyAvailable || liquidity.maxBuyFairSats <= 0n) {
    return { open: false, reason: 'unavailable' };
  }
  return { open: true, minSats: 0n, maxSats: liquidity.maxBuyFairSats };
}

export type AmountCheck =
  | { ok: true; sats: bigint }
  | { ok: false; reason: 'empty' | 'malformed' | 'below_min' | 'above_max' };

/** A FAIR amount a reader wants to sell, against the open gate's limits. */
export function checkSellAmount(raw: string, gate: Gate): AmountCheck {
  if (raw.trim().length === 0) return { ok: false, reason: 'empty' };
  const sats = parseFair(raw);
  if (sats === null || sats <= 0n) return { ok: false, reason: 'malformed' };
  const min = gate.open ? gate.minSats : FALLBACK_MIN_DEPOSIT_SATS;
  if (sats < min) return { ok: false, reason: 'below_min' };
  if (gate.open && sats > gate.maxSats) return { ok: false, reason: 'above_max' };
  return { ok: true, sats };
}

/**
 * The last check before a deposit address is requested, run on a fresh
 * liquidity read rather than the one the screen rendered from.
 */
export function mayRequestDepositAddress(
  liquidity: SwapLiquidity | null | undefined,
  sats: bigint,
): boolean {
  const gate = sellGate(liquidity);
  return gate.open && sats >= gate.minSats && sats <= gate.maxSats;
}
