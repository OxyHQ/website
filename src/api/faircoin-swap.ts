/**
 * Client for the bridge's swap helper endpoints and the deposit endpoints.
 *
 * None of these move money. `/api/swap/*` only reports what Uniswap would pay
 * and whether the bridge's own pool can fill it; the reader's wallet signs every
 * swap. The old custodial `/api/buy/*` endpoints are never called.
 */
import { z } from 'zod';
import { type PayCurrency, verifyUniswapConfig } from '../lib/swap/config';
import { BridgeApiError, bridgeGet, bridgePost } from './faircoin-bridge';

/** The bridge sends integers as strings; a bare JSON number is accepted too. */
const integer = z
  .union([z.string(), z.number()])
  .transform((value) => String(value))
  .pipe(z.string().regex(/^\d+$/));

const liquiditySchema = z.object({
  buyAvailable: z.boolean(),
  sellAvailable: z.boolean(),
  paused: z.boolean(),
  poolWfairWei: integer.optional(),
  poolUsdcMicro: integer.optional(),
  minDepositFairSats: integer,
  maxBuyFairSats: integer,
  maxSellFairSats: integer,
  slippageBpsDefault: z.number().int().optional(),
  uniswap: z.object({
    chainId: z.number(),
    swapRouter02: z.string(),
    wfair: z.string(),
    usdc: z.string(),
    weth: z.string(),
    wfairUsdcPoolFee: z.number(),
    wethUsdcPoolFee: z.number(),
  }),
});

export interface SwapLiquidity {
  buyAvailable: boolean;
  sellAvailable: boolean;
  paused: boolean;
  minDepositFairSats: bigint;
  maxBuyFairSats: bigint;
  maxSellFairSats: bigint;
}

/**
 * Reads `/api/swap/liquidity`. A response that names a router, token or fee this
 * build does not know is reported as "everything unavailable": the screen trades
 * only against the contracts written in `lib/swap/config.ts`.
 */
export function parseLiquidity(json: unknown): SwapLiquidity {
  const parsed = liquiditySchema.parse(json);
  const known = verifyUniswapConfig(parsed.uniswap);
  return {
    buyAvailable: known && !parsed.paused && parsed.buyAvailable,
    sellAvailable: known && !parsed.paused && parsed.sellAvailable,
    paused: parsed.paused,
    minDepositFairSats: BigInt(parsed.minDepositFairSats),
    maxBuyFairSats: BigInt(parsed.maxBuyFairSats),
    maxSellFairSats: BigInt(parsed.maxSellFairSats),
  };
}

export async function fetchLiquidity(signal?: AbortSignal): Promise<SwapLiquidity> {
  return parseLiquidity((await bridgeGet('/api/swap/liquidity', signal)).json);
}

const availableQuoteSchema = z.object({
  available: z.literal(true),
  direction: z.enum(['buy', 'sell']),
  currency: z.enum(['USDC', 'ETH']),
  amountIn: z.string(),
  amountInRaw: integer,
  amountOut: z.string(),
  amountOutRaw: integer,
  amountOutFairSats: integer.optional(),
  slippageBps: z.number().int(),
});

const unavailableQuoteSchema = z.object({
  available: z.literal(false),
  reason: z
    .enum(['insufficient_liquidity', 'below_minimum', 'paused'])
    .catch('insufficient_liquidity'),
  maxSellFairSats: integer.optional(),
  minDepositFairSats: integer.optional(),
});

export type QuoteUnavailableReason = 'insufficient_liquidity' | 'below_minimum' | 'paused';

export type SwapQuote =
  | {
      available: true;
      direction: 'buy' | 'sell';
      currency: PayCurrency;
      amountInRaw: bigint;
      /** USDC or ETH out for a sale; the Base token (18 decimals) out for a purchase. */
      amountOutRaw: bigint;
      /** Whole satoshis of FAIR a purchase delivers, when the bridge states it. */
      amountOutFairSats: bigint | null;
    }
  | {
      available: false;
      reason: QuoteUnavailableReason;
      maxSellFairSats: bigint | null;
      minDepositFairSats: bigint | null;
    };

export function parseQuote(json: unknown): SwapQuote {
  if (
    typeof json === 'object' &&
    json !== null &&
    'available' in json &&
    json.available === false
  ) {
    const quote = unavailableQuoteSchema.parse(json);
    return {
      available: false,
      reason: quote.reason,
      maxSellFairSats: quote.maxSellFairSats ? BigInt(quote.maxSellFairSats) : null,
      minDepositFairSats: quote.minDepositFairSats ? BigInt(quote.minDepositFairSats) : null,
    };
  }
  const quote = availableQuoteSchema.parse(json);
  return {
    available: true,
    direction: quote.direction,
    currency: quote.currency,
    amountInRaw: BigInt(quote.amountInRaw),
    amountOutRaw: BigInt(quote.amountOutRaw),
    amountOutFairSats: quote.amountOutFairSats ? BigInt(quote.amountOutFairSats) : null,
  };
}

export interface QuoteRequest {
  direction: 'buy' | 'sell';
  currency: PayCurrency;
  /** Decimal text in the paid token: USDC or ETH for a purchase, FAIR for a sale. */
  amountIn: string;
  slippageBps: number;
}

export async function fetchQuote(request: QuoteRequest, signal?: AbortSignal): Promise<SwapQuote> {
  const query = new URLSearchParams({
    direction: request.direction,
    currency: request.currency,
    amountIn: request.amountIn,
    slippageBps: String(request.slippageBps),
  });
  try {
    return parseQuote((await bridgeGet(`/api/swap/quote?${query}`, signal)).json);
  } catch (err) {
    // An "unavailable" answer may arrive as a 4xx that still carries the reason.
    if (err instanceof BridgeApiError && err.status >= 400 && err.status < 500) {
      if (
        err.code === 'below_minimum' ||
        err.code === 'insufficient_liquidity' ||
        err.code === 'paused'
      ) {
        return {
          available: false,
          reason: err.code,
          maxSellFairSats: null,
          minDepositFairSats: null,
        };
      }
    }
    throw err;
  }
}

const addressCheckSchema = z.object({ valid: z.boolean() });

/** The bridge's own check that a FairCoin address decodes and can receive a release. */
export async function validateFairAddress(address: string, signal?: AbortSignal): Promise<boolean> {
  const query = new URLSearchParams({ address });
  const { json } = await bridgeGet(`/api/swap/validate-address?${query}`, signal);
  return addressCheckSchema.parse(json).valid;
}

// ── Deposits (sell) ─────────────────────────────────────────────────────────

const DEPOSIT_STATUSES = [
  'AWAITING',
  'DETECTED',
  'CONFIRMED',
  'MINTING',
  'MINTED',
  'FAILED',
] as const;
export type DepositStatus = (typeof DEPOSIT_STATUSES)[number];

const intentSchema = z.object({
  id: z.string().min(1),
  baseAddress: z.string(),
  fairAddress: z.string().min(20),
  status: z.string(),
});

export interface DepositIntent {
  id: string;
  /** The FairCoin address the reader sends FAIR to. */
  fairAddress: string;
}

/** Asks the bridge for a FairCoin deposit address that mints to `baseAddress`. */
export async function createDepositIntent(baseAddress: string): Promise<DepositIntent> {
  const { json } = await bridgePost('/api/bridge/deposit/intent', { baseAddress });
  const intent = intentSchema.parse(json);
  return { id: intent.id, fairAddress: intent.fairAddress };
}

const depositStatusSchema = z.object({
  id: z.string(),
  status: z.enum(DEPOSIT_STATUSES),
  amountSats: z.string().optional(),
  amountWei: z.string().optional(),
  baseMintTxHash: z.string().nullish(),
  refund: z.object({ state: z.string() }).nullish(),
  hold: z.object({ reason: z.string() }).nullish(),
});

export interface DepositState {
  status: DepositStatus;
  /** What the bridge minted, in the Base token's 18 decimals; `0n` until it has. */
  mintedWei: bigint;
  refunding: boolean;
  held: boolean;
}

export const TERMINAL_DEPOSIT_STATUSES: ReadonlySet<DepositStatus> = new Set(['MINTED', 'FAILED']);

export async function fetchDepositStatus(id: string, signal?: AbortSignal): Promise<DepositState> {
  const { json } = await bridgeGet(`/api/bridge/deposit/status/${encodeURIComponent(id)}`, signal);
  const deposit = depositStatusSchema.parse(json);
  return {
    status: deposit.status,
    mintedWei:
      deposit.amountWei && /^\d+$/.test(deposit.amountWei) ? BigInt(deposit.amountWei) : 0n,
    refunding: deposit.refund != null,
    held: deposit.hold != null,
  };
}
