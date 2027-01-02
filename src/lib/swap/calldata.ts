/**
 * The exact transactions the reader's wallet is asked to sign.
 *
 * Paths, fees, tokens and the router are built here from `config.ts`; the bridge
 * supplies amounts only. Every swap goes through `multicall(deadline, …)` so a
 * transaction left pending does not fill an hour later at a stale price.
 */
import { type Address, type Hex, encodeFunctionData, encodePacked } from 'viem';
import {
  ADDRESS_THIS,
  ERC20_ABI,
  type PayCurrency,
  SWAP_ROUTER_02,
  SWAP_ROUTER_ABI,
  USDC_ADDRESS,
  WETH_ADDRESS,
  WETH_USDC_FEE,
  WFAIR_TOKEN,
  WFAIR_USDC_FEE,
} from './config';

export interface SwapTransaction {
  to: Address;
  data: Hex;
  /** Wei of ETH sent with the transaction; `0n` unless the reader pays in ETH. */
  value: bigint;
}

/** Uniswap v3 path: `token (20 bytes) · fee (3 bytes) · token …`. */
export function encodePath(tokens: readonly Address[], fees: readonly number[]): Hex {
  if (tokens.length < 2 || fees.length !== tokens.length - 1) {
    throw new RangeError('A path needs one fee between each pair of tokens');
  }
  const types: ('address' | 'uint24')[] = ['address'];
  const values: (Address | number)[] = [tokens[0] as Address];
  fees.forEach((fee, index) => {
    types.push('uint24', 'address');
    values.push(fee, tokens[index + 1] as Address);
  });
  return encodePacked(types, values);
}

/** ETH → USDC → WFAIR. */
export const BUY_ETH_PATH = encodePath(
  [WETH_ADDRESS, USDC_ADDRESS, WFAIR_TOKEN],
  [WETH_USDC_FEE, WFAIR_USDC_FEE],
);

/** WFAIR → USDC → WETH. */
export const SELL_ETH_PATH = encodePath(
  [WFAIR_TOKEN, USDC_ADDRESS, WETH_ADDRESS],
  [WFAIR_USDC_FEE, WETH_USDC_FEE],
);

interface SwapArguments {
  currency: PayCurrency;
  /** The reader's own address: the only place tokens are ever sent. */
  recipient: Address;
  amountInRaw: bigint;
  amountOutMinimumRaw: bigint;
  deadline: bigint;
}

function exactInputSingle(args: {
  tokenIn: Address;
  tokenOut: Address;
  recipient: Address;
  amountInRaw: bigint;
  amountOutMinimumRaw: bigint;
}): Hex {
  return encodeFunctionData({
    abi: SWAP_ROUTER_ABI,
    functionName: 'exactInputSingle',
    args: [
      {
        tokenIn: args.tokenIn,
        tokenOut: args.tokenOut,
        fee: WFAIR_USDC_FEE,
        recipient: args.recipient,
        amountIn: args.amountInRaw,
        amountOutMinimum: args.amountOutMinimumRaw,
        sqrtPriceLimitX96: 0n,
      },
    ],
  });
}

function exactInput(args: {
  path: Hex;
  recipient: Address;
  amountInRaw: bigint;
  amountOutMinimumRaw: bigint;
}): Hex {
  return encodeFunctionData({
    abi: SWAP_ROUTER_ABI,
    functionName: 'exactInput',
    args: [
      {
        path: args.path,
        recipient: args.recipient,
        amountIn: args.amountInRaw,
        amountOutMinimum: args.amountOutMinimumRaw,
      },
    ],
  });
}

function multicall(deadline: bigint, calls: readonly Hex[]): Hex {
  return encodeFunctionData({
    abi: SWAP_ROUTER_ABI,
    functionName: 'multicall',
    args: [deadline, [...calls]],
  });
}

/** Pay USDC or ETH, receive the Base token to the reader's own address. */
export function buildBuyTransaction(args: SwapArguments): SwapTransaction {
  const { currency, recipient, amountInRaw, amountOutMinimumRaw, deadline } = args;
  const call =
    currency === 'USDC'
      ? exactInputSingle({
          tokenIn: USDC_ADDRESS,
          tokenOut: WFAIR_TOKEN,
          recipient,
          amountInRaw,
          amountOutMinimumRaw,
        })
      : exactInput({ path: BUY_ETH_PATH, recipient, amountInRaw, amountOutMinimumRaw });
  return {
    to: SWAP_ROUTER_02,
    data: multicall(deadline, [call]),
    value: currency === 'ETH' ? amountInRaw : 0n,
  };
}

/** Sell the Base token for USDC, or for ETH unwrapped by the router on the way out. */
export function buildSellTransaction(args: SwapArguments): SwapTransaction {
  const { currency, recipient, amountInRaw, amountOutMinimumRaw, deadline } = args;
  if (currency === 'USDC') {
    return {
      to: SWAP_ROUTER_02,
      data: multicall(deadline, [
        exactInputSingle({
          tokenIn: WFAIR_TOKEN,
          tokenOut: USDC_ADDRESS,
          recipient,
          amountInRaw,
          amountOutMinimumRaw,
        }),
      ]),
      value: 0n,
    };
  }
  return {
    to: SWAP_ROUTER_02,
    data: multicall(deadline, [
      exactInput({
        path: SELL_ETH_PATH,
        recipient: ADDRESS_THIS,
        amountInRaw,
        amountOutMinimumRaw,
      }),
      encodeFunctionData({
        abi: SWAP_ROUTER_ABI,
        functionName: 'unwrapWETH9',
        args: [amountOutMinimumRaw, recipient],
      }),
    ]),
    value: 0n,
  };
}

/** `approve(router, amount)`, for the token the reader is about to spend. */
export function buildApprovalData(amount: bigint): Hex {
  return encodeFunctionData({
    abi: ERC20_ABI,
    functionName: 'approve',
    args: [SWAP_ROUTER_02, amount],
  });
}
