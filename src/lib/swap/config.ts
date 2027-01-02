/**
 * Fixed facts about the Base deployment the Buy/Sell screen trades against.
 *
 * Every address here is public and lives in code on purpose: the swap is built
 * in the reader's browser and signed by their own wallet, so the contracts it
 * calls must never come from a server response. `verifyUniswapConfig` rejects
 * a bridge that reports anything else.
 */
import { type Abi, type Address, getAddress } from 'viem';
import { WFAIR_ADDRESS, WFAIR_DECIMALS } from '../wfair-contract';

export { WFAIR_DECIMALS };

export const BASE_CHAIN_ID = 8453 as const;

export const SWAP_ROUTER_02: Address = '0x2626664c2603336E57B271c5C0b26F421741e481';
export const USDC_ADDRESS: Address = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
export const WETH_ADDRESS: Address = '0x4200000000000000000000000000000000000006';
export const WFAIR_TOKEN: Address = WFAIR_ADDRESS;

/** SwapRouter02's marker for "keep the tokens in the router" between two hops. */
export const ADDRESS_THIS: Address = '0x0000000000000000000000000000000000000002';

export const WFAIR_USDC_FEE = 3000;
export const WETH_USDC_FEE = 500;

/** 1%. The screen shows no slippage setting; this is the only value it ever uses. */
export const DEFAULT_SLIPPAGE_BPS = 100;
/** A swap that sits unmined longer than this reverts instead of filling late. */
export const SWAP_DEADLINE_SECONDS = 20 * 60;

export type PayCurrency = 'USDC' | 'ETH';
export const PAY_CURRENCIES: readonly PayCurrency[] = ['USDC', 'ETH'];

export const FAIR_DECIMALS = 8;
export const CURRENCY_DECIMALS: Record<PayCurrency, number> = { USDC: 6, ETH: 18 };

/** One satoshi of FAIR is 1e10 wei of the Base token. */
export const WEI_PER_SAT = 10n ** 10n;

/** The bridge's minimum deposit, used only until `/api/swap/liquidity` reports it. */
export const FALLBACK_MIN_DEPOSIT_SATS = 10n * 10n ** 8n;

export const ERC20_ABI = [
  {
    type: 'function',
    name: 'allowance',
    stateMutability: 'view',
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'approve',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ type: 'bool' }],
  },
  {
    type: 'function',
    name: 'balanceOf',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'event',
    name: 'Transfer',
    inputs: [
      { name: 'from', type: 'address', indexed: true },
      { name: 'to', type: 'address', indexed: true },
      { name: 'value', type: 'uint256', indexed: false },
    ],
    anonymous: false,
  },
] as const satisfies Abi;

/** The slice of Uniswap's SwapRouter02 this screen calls. */
export const SWAP_ROUTER_ABI = [
  {
    type: 'function',
    name: 'exactInputSingle',
    stateMutability: 'payable',
    inputs: [
      {
        name: 'params',
        type: 'tuple',
        components: [
          { name: 'tokenIn', type: 'address' },
          { name: 'tokenOut', type: 'address' },
          { name: 'fee', type: 'uint24' },
          { name: 'recipient', type: 'address' },
          { name: 'amountIn', type: 'uint256' },
          { name: 'amountOutMinimum', type: 'uint256' },
          { name: 'sqrtPriceLimitX96', type: 'uint160' },
        ],
      },
    ],
    outputs: [{ name: 'amountOut', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'exactInput',
    stateMutability: 'payable',
    inputs: [
      {
        name: 'params',
        type: 'tuple',
        components: [
          { name: 'path', type: 'bytes' },
          { name: 'recipient', type: 'address' },
          { name: 'amountIn', type: 'uint256' },
          { name: 'amountOutMinimum', type: 'uint256' },
        ],
      },
    ],
    outputs: [{ name: 'amountOut', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'unwrapWETH9',
    stateMutability: 'payable',
    inputs: [
      { name: 'amountMinimum', type: 'uint256' },
      { name: 'recipient', type: 'address' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'multicall',
    stateMutability: 'payable',
    inputs: [
      { name: 'deadline', type: 'uint256' },
      { name: 'data', type: 'bytes[]' },
    ],
    outputs: [{ name: 'results', type: 'bytes[]' }],
  },
] as const satisfies Abi;

/** Whether the bridge's reported Uniswap deployment is the one this code trades against. */
export function verifyUniswapConfig(reported: {
  chainId: number;
  swapRouter02: string;
  wfair: string;
  usdc: string;
  weth: string;
  wfairUsdcPoolFee: number;
  wethUsdcPoolFee: number;
}): boolean {
  const same = (a: string, b: Address) => {
    try {
      return getAddress(a) === getAddress(b);
    } catch {
      return false;
    }
  };
  return (
    reported.chainId === BASE_CHAIN_ID &&
    same(reported.swapRouter02, SWAP_ROUTER_02) &&
    same(reported.wfair, WFAIR_TOKEN) &&
    same(reported.usdc, USDC_ADDRESS) &&
    same(reported.weth, WETH_ADDRESS) &&
    reported.wfairUsdcPoolFee === WFAIR_USDC_FEE &&
    reported.wethUsdcPoolFee === WETH_USDC_FEE
  );
}
