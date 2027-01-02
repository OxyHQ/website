/**
 * Amount parsing and the quote / slippage arithmetic.
 *
 * All money is `bigint` in the token's smallest unit; a JS number never holds
 * an amount that is later signed.
 */
import { formatUnits, parseUnits } from 'viem';
import { DEFAULT_SLIPPAGE_BPS, FAIR_DECIMALS, WEI_PER_SAT } from './config';

const BPS_DENOMINATOR = 10_000n;
const MAX_SLIPPAGE_BPS = 5_000;

/**
 * Turns what a reader typed into one decimal string: trims, reads a single
 * comma as the decimal separator (`0,5`), and completes a bare `.5` or `5.`.
 * Returns `null` for anything that is not a plain non-negative decimal.
 */
export function normalizeDecimalInput(raw: string): string | null {
  let text = raw.trim();
  if (text.length === 0) return null;
  if (!text.includes('.') && (text.match(/,/g) ?? []).length === 1) text = text.replace(',', '.');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(text)) return null;
  if (text.startsWith('.')) text = `0${text}`;
  if (text.endsWith('.')) text = text.slice(0, -1);
  return text;
}

/** `null` when the text is not a decimal, or has more fractional digits than the token has. */
export function parseAmount(raw: string, decimals: number): bigint | null {
  const text = normalizeDecimalInput(raw);
  if (text === null) return null;
  const fraction = text.split('.')[1] ?? '';
  if (fraction.length > decimals) return null;
  return parseUnits(text, decimals);
}

/** The amount as text with at most `maxFraction` digits, cut (never rounded up) and trimmed. */
export function formatAmount(value: bigint, decimals: number, maxFraction = decimals): string {
  const [whole = '0', fraction = ''] = formatUnits(value, decimals).split('.');
  const kept = fraction.slice(0, maxFraction).replace(/0+$/, '');
  return kept.length > 0 ? `${whole}.${kept}` : whole;
}

export function parseFair(raw: string): bigint | null {
  return parseAmount(raw, FAIR_DECIMALS);
}

export function formatFair(sats: bigint): string {
  return formatAmount(sats, FAIR_DECIMALS);
}

/** What a swap may deliver at worst: `amountOut` less the slippage, rounded down. */
export function applySlippage(amountOutRaw: bigint, slippageBps: number): bigint {
  if (!Number.isInteger(slippageBps) || slippageBps < 0 || slippageBps > MAX_SLIPPAGE_BPS) {
    throw new RangeError(`slippageBps must be an integer from 0 to ${MAX_SLIPPAGE_BPS}`);
  }
  return (amountOutRaw * (BPS_DENOMINATOR - BigInt(slippageBps))) / BPS_DENOMINATOR;
}

export function minimumOut(amountOutRaw: bigint): bigint {
  return applySlippage(amountOutRaw, DEFAULT_SLIPPAGE_BPS);
}

export function weiToSats(wei: bigint): bigint {
  return wei / WEI_PER_SAT;
}

export function satsToWei(sats: bigint): bigint {
  return sats * WEI_PER_SAT;
}

/**
 * The part of a token balance the bridge can turn into whole satoshis of FAIR.
 * Anything finer than 1e-8 stays in the wallet as dust rather than failing the burn.
 */
export function wholeSatWei(wei: bigint): bigint {
  return wei - (wei % WEI_PER_SAT);
}

/** A unix deadline `seconds` after `nowMs`. */
export function deadlineFrom(nowMs: number, seconds: number): bigint {
  return BigInt(Math.floor(nowMs / 1000) + seconds);
}

/**
 * What a wallet's Base-token balance is worth delivering as FAIR: whole satoshis
 * only. Anything under one satoshi (1e-8 FAIR) is dust and counts as nothing, so
 * a wallet holding only dust is never offered a delivery the bridge would refuse.
 */
export function claimableWei(balanceWei: bigint): bigint {
  return wholeSatWei(balanceWei);
}
