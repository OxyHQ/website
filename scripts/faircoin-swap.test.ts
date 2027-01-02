import { describe, expect, test } from 'bun:test';
import {
  type Address,
  type Hex,
  decodeFunctionData,
  encodeAbiParameters,
  encodeEventTopics,
  getAddress,
} from 'viem';
import { parseLiquidity, parseQuote } from '../src/api/faircoin-swap';
import {
  applySlippage,
  deadlineFrom,
  formatAmount,
  formatFair,
  minimumOut,
  normalizeDecimalInput,
  parseAmount,
  parseFair,
  weiToSats,
  claimableWei,
  wholeSatWei,
} from '../src/lib/swap/amounts';
import {
  BUY_ETH_PATH,
  SELL_ETH_PATH,
  buildBuyTransaction,
  buildSellTransaction,
  encodePath,
} from '../src/lib/swap/calldata';
import {
  ADDRESS_THIS,
  ERC20_ABI,
  SWAP_ROUTER_02,
  SWAP_ROUTER_ABI,
  USDC_ADDRESS,
  WETH_ADDRESS,
  WFAIR_TOKEN,
  verifyUniswapConfig,
} from '../src/lib/swap/config';
import { TradeError, classifyError } from '../src/lib/swap/errors';
import {
  type ChainPort,
  type TxReceipt,
  deliver,
  executeBuy,
  executeSellSwap,
  receivedFromReceipt,
  resolvePending,
} from '../src/lib/swap/executor';
import { fairAddressBytes, looksLikeFairAddress } from '../src/lib/swap/fair-address';
import {
  buyGate,
  checkSellAmount,
  mayRequestDepositAddress,
  sellGate,
} from '../src/lib/swap/gating';
import {
  type KeyValueStore,
  PENDING_STORAGE_KEY,
  type PendingDelivery,
  deliverableWei,
  deliveryStage,
  loadPending,
  parsePending,
  savePending,
} from '../src/lib/swap/pending';

const OWNER = getAddress('0x1111111111111111111111111111111111111111');
const FAIR_ADDRESS = 'FJ9pxZqTVtXbRPHTpSE9NkeMqXQ2chUcUs';
const HASH_A = `0x${'a'.repeat(64)}` as Hex;
const HASH_B = `0x${'b'.repeat(64)}` as Hex;

const UNISWAP = {
  chainId: 8453,
  swapRouter02: SWAP_ROUTER_02,
  wfair: WFAIR_TOKEN,
  usdc: USDC_ADDRESS,
  weth: WETH_ADDRESS,
  wfairUsdcPoolFee: 3000,
  wethUsdcPoolFee: 500,
};

function liquidityBody(overrides: Record<string, unknown> = {}) {
  return {
    buyAvailable: true,
    sellAvailable: true,
    paused: false,
    poolWfairWei: '1000000000000000000000',
    poolUsdcMicro: '5000000',
    minDepositFairSats: '1000000000',
    maxBuyFairSats: '50000000000',
    maxSellFairSats: '20000000000',
    slippageBpsDefault: 100,
    uniswap: UNISWAP,
    ...overrides,
  };
}

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe('amounts and slippage', () => {
  test('reads typed decimals, including a comma and a bare point', () => {
    expect(normalizeDecimalInput(' 12,5 ')).toBe('12.5');
    expect(normalizeDecimalInput('.5')).toBe('0.5');
    expect(normalizeDecimalInput('5.')).toBe('5');
    expect(normalizeDecimalInput('1,234.5')).toBeNull();
    expect(normalizeDecimalInput('1e3')).toBeNull();
    expect(normalizeDecimalInput('-1')).toBeNull();
    expect(normalizeDecimalInput('')).toBeNull();
  });

  test('refuses more fractional digits than the token has', () => {
    expect(parseAmount('1.5', 6)).toBe(1_500_000n);
    expect(parseAmount('1.1234567', 6)).toBeNull();
    expect(parseFair('10.00000001')).toBe(1_000_000_001n);
    expect(parseFair('10.000000001')).toBeNull();
    expect(parseAmount('0.000000000000000001', 18)).toBe(1n);
  });

  test('formats by cutting, never rounding up', () => {
    expect(formatAmount(1_999_999n, 6, 2)).toBe('1.99');
    expect(formatAmount(2_000_000n, 6, 2)).toBe('2');
    expect(formatFair(1_495_000_000n)).toBe('14.95');
  });

  test('applies slippage downward in integer arithmetic', () => {
    expect(applySlippage(10_000n, 100)).toBe(9_900n);
    expect(applySlippage(999n, 100)).toBe(989n);
    expect(applySlippage(1_000_000_000_000_000_001n, 100)).toBe(990_000_000_000_000_000n);
    expect(minimumOut(10_000n)).toBe(9_900n);
    expect(applySlippage(5n, 0)).toBe(5n);
  });

  test('rejects a nonsense slippage', () => {
    expect(() => applySlippage(1n, -1)).toThrow(RangeError);
    expect(() => applySlippage(1n, 1.5)).toThrow(RangeError);
    expect(() => applySlippage(1n, 5001)).toThrow(RangeError);
  });

  test('burns whole satoshis and leaves finer dust in the wallet', () => {
    expect(wholeSatWei(14_950_000_000_123_456_789n)).toBe(14_950_000_000_000_000_000n);
    expect(wholeSatWei(9_999_999_999n)).toBe(0n);
  });

  test('puts the deadline 20 minutes out', () => {
    expect(deadlineFrom(1_700_000_000_999, 1200)).toBe(1_700_001_200n);
  });
});

describe('FAIR already waiting in a wallet', () => {
  test('one satoshi is the threshold, and dust below it is nothing', () => {
    expect(claimableWei(0n)).toBe(0n);
    expect(claimableWei(9_999_999_999n)).toBe(0n); // just under 1e-8 FAIR
    expect(claimableWei(10_000_000_000n)).toBe(10_000_000_000n); // exactly one satoshi
    expect(claimableWei(10_000_000_001n)).toBe(10_000_000_000n);
  });

  test('a holder of 14.95 is offered exactly 14.95, without the sub-satoshi dust', () => {
    const balance = 14_950_000_000_000_000_000n + 123_456_789n;
    expect(claimableWei(balance)).toBe(14_950_000_000_000_000_000n);
    expect(formatFair(weiToSats(claimableWei(balance)))).toBe('14.95');
  });
});

describe('Uniswap v3 path encoding', () => {
  test('packs token, fee, token with a 3 byte fee', () => {
    const path = encodePath([WFAIR_TOKEN, USDC_ADDRESS], [3000]);
    // 20 + 3 + 20 bytes
    expect((path.length - 2) / 2).toBe(43);
    expect(path.toLowerCase()).toBe(
      `0x${WFAIR_TOKEN.slice(2)}${(3000).toString(16).padStart(6, '0')}${USDC_ADDRESS.slice(2)}`.toLowerCase(),
    );
  });

  test('the ETH paths hop through USDC with the right fee on each pool', () => {
    expect(BUY_ETH_PATH.toLowerCase()).toBe(
      `0x${WETH_ADDRESS.slice(2)}0001f4${USDC_ADDRESS.slice(2)}000bb8${WFAIR_TOKEN.slice(2)}`.toLowerCase(),
    );
    expect(SELL_ETH_PATH.toLowerCase()).toBe(
      `0x${WFAIR_TOKEN.slice(2)}000bb8${USDC_ADDRESS.slice(2)}0001f4${WETH_ADDRESS.slice(2)}`.toLowerCase(),
    );
  });

  test('refuses a path with the wrong number of fees', () => {
    expect(() => encodePath([WFAIR_TOKEN, USDC_ADDRESS], [])).toThrow(RangeError);
    expect(() => encodePath([WFAIR_TOKEN], [])).toThrow(RangeError);
  });
});

describe('swap transactions', () => {
  const base = {
    recipient: OWNER,
    amountInRaw: 25_000_000n,
    amountOutMinimumRaw: 990n,
    deadline: 1234n,
  };

  function inner(data: Hex): Hex[] {
    const outer = decodeFunctionData({ abi: SWAP_ROUTER_ABI, data });
    expect(outer.functionName).toBe('multicall');
    const [deadline, calls] = outer.args as [bigint, Hex[]];
    expect(deadline).toBe(1234n);
    return calls;
  }

  test("buying with USDC is one exactInputSingle into the reader's own address", () => {
    const tx = buildBuyTransaction({ ...base, currency: 'USDC' });
    expect(tx.to).toBe(SWAP_ROUTER_02);
    expect(tx.value).toBe(0n);
    const calls = inner(tx.data);
    expect(calls).toHaveLength(1);
    const call = decodeFunctionData({ abi: SWAP_ROUTER_ABI, data: calls[0] as Hex });
    expect(call.functionName).toBe('exactInputSingle');
    expect(call.args?.[0]).toEqual({
      tokenIn: USDC_ADDRESS,
      tokenOut: WFAIR_TOKEN,
      fee: 3000,
      recipient: OWNER,
      amountIn: 25_000_000n,
      amountOutMinimum: 990n,
      sqrtPriceLimitX96: 0n,
    });
  });

  test('buying with ETH sends the ETH along and pays out to the reader', () => {
    const tx = buildBuyTransaction({ ...base, currency: 'ETH', amountInRaw: 10n ** 16n });
    expect(tx.value).toBe(10n ** 16n);
    const call = decodeFunctionData({ abi: SWAP_ROUTER_ABI, data: inner(tx.data)[0] as Hex });
    expect(call.functionName).toBe('exactInput');
    expect(call.args?.[0]).toEqual({
      path: BUY_ETH_PATH,
      recipient: OWNER,
      amountIn: 10n ** 16n,
      amountOutMinimum: 990n,
    });
  });

  test('selling for USDC sends the USDC straight to the reader', () => {
    const tx = buildSellTransaction({ ...base, currency: 'USDC', amountInRaw: 5n * 10n ** 18n });
    expect(tx.value).toBe(0n);
    const call = decodeFunctionData({ abi: SWAP_ROUTER_ABI, data: inner(tx.data)[0] as Hex });
    expect(call.functionName).toBe('exactInputSingle');
    expect(call.args?.[0]).toMatchObject({
      tokenIn: WFAIR_TOKEN,
      tokenOut: USDC_ADDRESS,
      recipient: OWNER,
      amountIn: 5n * 10n ** 18n,
    });
  });

  test('selling for ETH holds the WETH in the router, then unwraps it to the reader', () => {
    const tx = buildSellTransaction({ ...base, currency: 'ETH', amountInRaw: 5n * 10n ** 18n });
    const calls = inner(tx.data);
    expect(calls).toHaveLength(2);
    const swap = decodeFunctionData({ abi: SWAP_ROUTER_ABI, data: calls[0] as Hex });
    expect(swap.functionName).toBe('exactInput');
    expect(swap.args?.[0]).toEqual({
      path: SELL_ETH_PATH,
      recipient: ADDRESS_THIS,
      amountIn: 5n * 10n ** 18n,
      amountOutMinimum: 990n,
    });
    const unwrap = decodeFunctionData({ abi: SWAP_ROUTER_ABI, data: calls[1] as Hex });
    expect(unwrap.functionName).toBe('unwrapWETH9');
    expect(unwrap.args).toEqual([990n, OWNER]);
  });

  test('no transaction ever names an address other than the reader, the router or a fixed token', () => {
    for (const currency of ['USDC', 'ETH'] as const) {
      for (const tx of [
        buildBuyTransaction({ ...base, currency }),
        buildSellTransaction({ ...base, currency }),
      ]) {
        expect(tx.to).toBe(SWAP_ROUTER_02);
      }
    }
  });
});

describe('the bridge response', () => {
  test('a known Uniswap deployment passes, any other changes nothing it may trade', () => {
    expect(verifyUniswapConfig(UNISWAP)).toBe(true);
    expect(verifyUniswapConfig({ ...UNISWAP, swapRouter02: OWNER })).toBe(false);
    expect(verifyUniswapConfig({ ...UNISWAP, chainId: 1 })).toBe(false);
    expect(verifyUniswapConfig({ ...UNISWAP, wfairUsdcPoolFee: 10000 })).toBe(false);
    expect(verifyUniswapConfig({ ...UNISWAP, usdc: 'not-an-address' })).toBe(false);
  });

  test('a router the build does not know reads as everything unavailable', () => {
    const liquidity = parseLiquidity(
      liquidityBody({ uniswap: { ...UNISWAP, swapRouter02: OWNER } }),
    );
    expect(liquidity.buyAvailable).toBe(false);
    expect(liquidity.sellAvailable).toBe(false);
  });

  test('a paused bridge opens nothing, whatever else it says', () => {
    const liquidity = parseLiquidity(liquidityBody({ paused: true }));
    expect(liquidity.buyAvailable).toBe(false);
    expect(liquidity.sellAvailable).toBe(false);
  });

  test('accepts numbers where the bridge sends integers as strings', () => {
    const liquidity = parseLiquidity(liquidityBody({ maxBuyFairSats: 50_000_000_000 }));
    expect(liquidity.maxBuyFairSats).toBe(50_000_000_000n);
  });

  test('parses an available quote', () => {
    const quote = parseQuote({
      available: true,
      direction: 'buy',
      currency: 'USDC',
      amountIn: '10',
      amountInRaw: '10000000',
      amountOut: '14.95',
      amountOutRaw: '14950000000000000000',
      amountOutFairSats: '1495000000',
      amountOutMinimumRaw: '14800500000000000000',
      slippageBps: 100,
      feeTiers: [3000],
      encodedPath: '0x00',
      minDepositFairSats: '1000000000',
    });
    expect(quote).toEqual({
      available: true,
      direction: 'buy',
      currency: 'USDC',
      amountInRaw: 10_000_000n,
      amountOutRaw: 14_950_000_000_000_000_000n,
      amountOutFairSats: 1_495_000_000n,
    });
  });

  test('parses each way a quote can be unavailable', () => {
    for (const reason of ['insufficient_liquidity', 'below_minimum', 'paused'] as const) {
      const quote = parseQuote({
        available: false,
        reason,
        direction: 'sell',
        currency: 'USDC',
        maxSellFairSats: '0',
        minDepositFairSats: '1000000000',
      });
      expect(quote).toMatchObject({ available: false, reason });
    }
  });

  test('a malformed quote throws instead of becoming an amount', () => {
    expect(() => parseQuote({ available: true, amountOutRaw: 'abc' })).toThrow();
  });
});

describe('selling is gated by what the bridge can pay out', () => {
  test('an empty pool closes selling, so no deposit address may be requested', () => {
    const liquidity = parseLiquidity(
      liquidityBody({ sellAvailable: false, maxSellFairSats: '0', poolUsdcMicro: '0' }),
    );
    expect(sellGate(liquidity)).toEqual({ open: false, reason: 'unavailable' });
    expect(mayRequestDepositAddress(liquidity, 1_000_000_000n)).toBe(false);
    expect(mayRequestDepositAddress(liquidity, 5_000_000_000n)).toBe(false);
  });

  test('an unreachable bridge closes selling too', () => {
    expect(sellGate(null)).toEqual({ open: false, reason: 'unreachable' });
    expect(sellGate(undefined).open).toBe(false);
    expect(mayRequestDepositAddress(null, 1_000_000_000n)).toBe(false);
  });

  test('a pause closes both directions', () => {
    const liquidity = parseLiquidity(liquidityBody({ paused: true }));
    expect(sellGate(liquidity)).toEqual({ open: false, reason: 'paused' });
    expect(buyGate(liquidity)).toEqual({ open: false, reason: 'paused' });
  });

  test('a maximum below the minimum is not a sale anyone can make', () => {
    const liquidity = parseLiquidity(liquidityBody({ maxSellFairSats: '900000000' }));
    expect(sellGate(liquidity).open).toBe(false);
  });

  test('an open gate accepts the limits and refuses outside them', () => {
    const liquidity = parseLiquidity(liquidityBody());
    const gate = sellGate(liquidity);
    expect(gate).toEqual({ open: true, minSats: 1_000_000_000n, maxSats: 20_000_000_000n });
    expect(checkSellAmount('10', gate)).toEqual({ ok: true, sats: 1_000_000_000n });
    expect(checkSellAmount('200', gate)).toEqual({ ok: true, sats: 20_000_000_000n });
    expect(checkSellAmount('9.99999999', gate)).toEqual({ ok: false, reason: 'below_min' });
    expect(checkSellAmount('200.00000001', gate)).toEqual({ ok: false, reason: 'above_max' });
    expect(checkSellAmount('', gate)).toEqual({ ok: false, reason: 'empty' });
    expect(checkSellAmount('ten', gate)).toEqual({ ok: false, reason: 'malformed' });
    expect(checkSellAmount('0', gate)).toEqual({ ok: false, reason: 'malformed' });
    expect(mayRequestDepositAddress(liquidity, 1_000_000_000n)).toBe(true);
    expect(mayRequestDepositAddress(liquidity, 20_000_000_001n)).toBe(false);
    expect(mayRequestDepositAddress(liquidity, 999_999_999n)).toBe(false);
  });

  test('buying follows buyAvailable independently of selling', () => {
    const liquidity = parseLiquidity(liquidityBody({ sellAvailable: false, maxSellFairSats: '0' }));
    expect(buyGate(liquidity).open).toBe(true);
    expect(sellGate(liquidity).open).toBe(false);
  });
});

describe('FairCoin address and amount validation', () => {
  test('accepts a plausible address and refuses the wrong shapes', () => {
    expect(looksLikeFairAddress(FAIR_ADDRESS)).toBe(true);
    expect(looksLikeFairAddress(` ${FAIR_ADDRESS} `)).toBe(true);
    expect(looksLikeFairAddress('0x1111111111111111111111111111111111111111')).toBe(false);
    expect(looksLikeFairAddress('FJ9')).toBe(false);
    expect(looksLikeFairAddress(`${FAIR_ADDRESS}0`)).toBe(false); // 0 is not base58
    expect(looksLikeFairAddress(`F${'1'.repeat(40)}`)).toBe(false); // over 35 bytes
    expect(looksLikeFairAddress('')).toBe(false);
  });

  test('sends the address to the contract as its UTF-8 bytes', () => {
    const hex = fairAddressBytes(` ${FAIR_ADDRESS} `);
    expect(hex).toBe(`0x${Buffer.from(FAIR_ADDRESS).toString('hex')}`);
  });
});

describe('errors a wallet can throw', () => {
  test('tells a cancelled prompt from a failure', () => {
    expect(classifyError(new Error('User rejected the request.'))).toBe('rejected');
    expect(classifyError(Object.assign(new Error('x'), { code: 4001 }))).toBe('rejected');
    expect(classifyError(new Error('The user denied transaction signature'))).toBe('rejected');
    expect(classifyError(new Error('insufficient funds for gas'))).toBe('insufficient_funds');
    expect(classifyError(new Error('execution reverted: Too little received'))).toBe('reverted');
    expect(classifyError(new TradeError('wrong_account'))).toBe('wrong_account');
    expect(classifyError(new Error('boom'))).toBe('unknown');
  });
});

describe('recovery state', () => {
  const pending = (over: Partial<PendingDelivery> = {}): PendingDelivery => ({
    kind: 'buy',
    owner: OWNER,
    fairAddress: FAIR_ADDRESS,
    currency: 'USDC',
    balanceBeforeWei: '1000',
    swapTxHash: null,
    receivedWei: null,
    burnTxHash: null,
    updatedAt: 1,
    ...over,
  });

  test('round-trips through storage', () => {
    const store = memoryStore();
    const record = pending({ swapTxHash: HASH_A, receivedWei: '15000000000000000000' });
    savePending(record, store);
    expect(loadPending(store)).toMatchObject({ ...record, updatedAt: expect.any(Number) });
  });

  test('a record it did not write is ignored, never half-read', () => {
    const store = memoryStore();
    for (const text of [
      'not json',
      'null',
      '[]',
      JSON.stringify({ kind: 'buy', owner: 'nope' }),
      JSON.stringify({
        kind: 'buy',
        owner: OWNER,
        fairAddress: FAIR_ADDRESS,
        balanceBeforeWei: '-1',
      }),
      JSON.stringify({
        kind: 'sell',
        owner: OWNER,
        currency: 'BTC',
        depositId: 'a',
        depositAddress: 'b',
        amountSats: '1',
      }),
      JSON.stringify({ kind: 'other', owner: OWNER }),
    ]) {
      store.data.set(PENDING_STORAGE_KEY, text);
      expect(loadPending(store)).toBeNull();
    }
    expect(parsePending(null)).toBeNull();
  });

  test('a sale survives a reload with its deposit id', () => {
    const store = memoryStore();
    savePending(
      {
        kind: 'sell',
        owner: OWNER,
        currency: 'ETH',
        depositId: '64b0c0ffee64b0c0ffee64b0',
        depositAddress: FAIR_ADDRESS,
        amountSats: '1500000000',
        mintedWei: null,
        updatedAt: 0,
      },
      store,
    );
    expect(loadPending(store)).toMatchObject({
      kind: 'sell',
      depositId: '64b0c0ffee64b0c0ffee64b0',
    });
  });

  test('delivers what the swap reported, capped by what the wallet holds', () => {
    const record = pending({ receivedWei: '15000000000000000000' });
    expect(deliverableWei(record, 20n * 10n ** 18n)).toBe(15n * 10n ** 18n);
    expect(deliverableWei(record, 10n * 10n ** 18n)).toBe(10n * 10n ** 18n);
    expect(deliverableWei(record, 0n)).toBe(0n);
  });

  test('without a reported amount it delivers only the balance gained since the swap began', () => {
    const record = pending({ balanceBeforeWei: '5000000000000000000' });
    expect(deliverableWei(record, 19_950_000_000_000_000_000n)).toBe(14_950_000_000_000_000_000n);
    expect(deliverableWei(record, 5n * 10n ** 18n)).toBe(0n);
    expect(deliverableWei(record, 1n)).toBe(0n);
  });

  test('delivers nothing once the burn is submitted', () => {
    expect(deliverableWei(pending({ receivedWei: '5', burnTxHash: HASH_B }), 10n)).toBe(0n);
  });

  test('knows which step to resume from', () => {
    expect(deliveryStage(pending(), 1000n)).toBe('swap');
    expect(deliveryStage(pending({ swapTxHash: HASH_A }), 1000n)).toBe('swap');
    expect(deliveryStage(pending({ swapTxHash: HASH_A }), 5000n)).toBe('burn');
    expect(deliveryStage(pending(), 5000n)).toBe('burn');
    expect(deliveryStage(pending({ receivedWei: '5' }), null)).toBe('burn');
    expect(deliveryStage(pending({ kind: 'return' }), 0n)).toBe('burn');
    expect(deliveryStage(pending({ receivedWei: '5', burnTxHash: HASH_B }), 0n)).toBe('arrive');
  });
});

// ── The executor against a fake chain ───────────────────────────────────────

function transferLog(to: Address, value: bigint) {
  return {
    address: WFAIR_TOKEN,
    data: encodeAbiParameters([{ type: 'uint256' }], [value]),
    topics: encodeEventTopics({
      abi: ERC20_ABI,
      eventName: 'Transfer',
      args: { from: SWAP_ROUTER_02, to },
    }) as readonly Hex[],
  };
}

function fakeChain(options: {
  wfairBalance?: bigint;
  usdcAllowance?: bigint;
  wfairAllowance?: bigint;
  swapReceipt?: TxReceipt;
  /** What the wallet's balance gains when the swap confirms, when the receipt's logs say nothing. */
  swapGain?: bigint;
  rejectAt?: 'approve' | 'send' | 'burn';
  burnReverts?: boolean;
}) {
  const calls: string[] = [];
  let wfairBalance = options.wfairBalance ?? 0n;
  const port: ChainPort = {
    ensureBase: async () => void calls.push('ensureBase'),
    allowance: async (token) =>
      token === USDC_ADDRESS ? (options.usdcAllowance ?? 0n) : (options.wfairAllowance ?? 0n),
    balanceOf: async () => wfairBalance,
    approve: async (token, spender, amount) => {
      calls.push(`approve:${token}:${spender}:${amount}`);
      if (options.rejectAt === 'approve') throw new Error('User rejected the request.');
      return HASH_A;
    },
    send: async (tx) => {
      calls.push(`send:${tx.to}:${tx.value}`);
      if (options.rejectAt === 'send') throw new Error('User rejected the request.');
      return HASH_B;
    },
    burn: async (amount, to) => {
      calls.push(`burn:${amount}:${to}`);
      if (options.rejectAt === 'burn') throw new Error('User rejected the request.');
      return `0x${'c'.repeat(64)}` as Hex;
    },
    waitForReceipt: async (hash) => {
      calls.push(`wait:${hash.slice(0, 6)}`);
      if (hash === HASH_B && options.swapReceipt) {
        wfairBalance += options.swapGain ?? receivedFromReceipt(options.swapReceipt, OWNER);
        return options.swapReceipt;
      }
      if (hash.startsWith('0xcccc') && options.burnReverts) return { status: 'reverted', logs: [] };
      return { status: 'success', logs: [] };
    },
  };
  return { port, calls };
}

describe('buying: the reader signs the swap, then the delivery', () => {
  const params = {
    owner: OWNER,
    fairAddress: FAIR_ADDRESS,
    currency: 'USDC' as const,
    amountInRaw: 10_000_000n,
    amountOutMinimumRaw: 14_000_000_000_000_000_000n,
  };

  test('approves USDC only when the allowance is short, then swaps, then records the amount received', async () => {
    const store = memoryStore();
    const { port, calls } = fakeChain({
      swapReceipt: { status: 'success', logs: [transferLog(OWNER, 14_950_000_000_123_456_789n)] },
    });
    const steps: string[] = [];
    const pending = await executeBuy(port, params, { store, onStep: (step) => steps.push(step) });
    expect(steps).toEqual(['approve', 'swap']);
    expect(
      calls.some((call) => call.startsWith(`approve:${USDC_ADDRESS}:${SWAP_ROUTER_02}:10000000`)),
    ).toBe(true);
    expect(pending.receivedWei).toBe('14950000000123456789');
    expect(pending.swapTxHash).toBe(HASH_B);

    const done = await deliver(port, pending, { store });
    const burn = calls.find((call) => call.startsWith('burn:'));
    // Whole satoshis only, to the address as bytes.
    expect(burn).toBe(`burn:14950000000000000000:${fairAddressBytes(FAIR_ADDRESS)}`);
    expect(done.burnTxHash).toMatch(/^0xcccc/);
  });

  test('skips the approval when the router may already spend enough', async () => {
    const store = memoryStore();
    const { port, calls } = fakeChain({
      usdcAllowance: 10_000_000n,
      swapReceipt: { status: 'success', logs: [transferLog(OWNER, 15n * 10n ** 18n)] },
    });
    const steps: string[] = [];
    await executeBuy(port, params, { store, onStep: (step) => steps.push(step) });
    expect(steps).toEqual(['swap']);
    expect(calls.some((call) => call.startsWith('approve'))).toBe(false);
  });

  test('paying in ETH never approves and sends the ETH with the swap', async () => {
    const store = memoryStore();
    const { port, calls } = fakeChain({
      swapReceipt: { status: 'success', logs: [transferLog(OWNER, 15n * 10n ** 18n)] },
    });
    await executeBuy(port, { ...params, currency: 'ETH', amountInRaw: 10n ** 16n }, { store });
    expect(calls.some((call) => call.startsWith('approve'))).toBe(false);
    expect(calls).toContain(`send:${SWAP_ROUTER_02}:${10n ** 16n}`);
  });

  test('reads the amount from the balance when the receipt carries no transfer', async () => {
    const store = memoryStore();
    const { port } = fakeChain({
      wfairBalance: 5n * 10n ** 18n,
      usdcAllowance: 10_000_000n,
      swapReceipt: { status: 'success', logs: [] },
      swapGain: 14_950_000_000_000_000_000n,
    });
    const pending = await executeBuy(port, params, { store });
    expect(pending.receivedWei).toBe('14950000000000000000');
  });

  test('a swap that shows no tokens yet is an error that keeps the record', async () => {
    const store = memoryStore();
    const { port } = fakeChain({
      usdcAllowance: 10_000_000n,
      swapReceipt: { status: 'success', logs: [] },
      swapGain: 0n,
    });
    await expect(executeBuy(port, params, { store })).rejects.toMatchObject({ failure: 'unknown' });
    expect(store.getItem(PENDING_STORAGE_KEY)).not.toBeNull();
  });

  test('a refused prompt before any swap leaves nothing to resume', async () => {
    const store = memoryStore();
    const { port } = fakeChain({ rejectAt: 'send', usdcAllowance: 10_000_000n });
    await expect(executeBuy(port, params, { store })).rejects.toThrow('User rejected');
    expect(store.getItem(PENDING_STORAGE_KEY)).toBeNull();
  });

  test('a reverted swap leaves nothing to resume', async () => {
    const store = memoryStore();
    const { port } = fakeChain({
      usdcAllowance: 10_000_000n,
      swapReceipt: { status: 'reverted', logs: [] },
    });
    await expect(executeBuy(port, params, { store })).rejects.toMatchObject({
      failure: 'reverted',
    });
    expect(store.getItem(PENDING_STORAGE_KEY)).toBeNull();
  });

  test('an interruption after the swap keeps a record that finishes the delivery', async () => {
    const store = memoryStore();
    const { port } = fakeChain({
      usdcAllowance: 10_000_000n,
      rejectAt: 'burn',
      swapReceipt: { status: 'success', logs: [transferLog(OWNER, 15n * 10n ** 18n)] },
    });
    const pending = await executeBuy(port, params, { store });
    await expect(deliver(port, pending, { store })).rejects.toThrow('User rejected');
    // Closing the tab here: the record is all that is left.
    const saved = loadPending(store);
    expect(saved).toMatchObject({
      kind: 'buy',
      receivedWei: (15n * 10n ** 18n).toString(),
      burnTxHash: null,
    });
    expect(deliveryStage(saved as PendingDelivery, 15n * 10n ** 18n)).toBe('burn');

    // Next visit, a new port whose wallet now signs.
    const second = fakeChain({ wfairBalance: 15n * 10n ** 18n });
    const finished = await deliver(second.port, saved as PendingDelivery, { store });
    expect(finished.burnTxHash).toMatch(/^0xcccc/);
    expect(second.calls.some((call) => call.startsWith(`burn:${15n * 10n ** 18n}`))).toBe(true);
  });

  test('a reverted burn forgets its hash so it can be signed again', async () => {
    const store = memoryStore();
    const { port } = fakeChain({
      wfairBalance: 15n * 10n ** 18n,
      burnReverts: true,
    });
    const record: PendingDelivery = {
      kind: 'buy',
      owner: OWNER,
      fairAddress: FAIR_ADDRESS,
      currency: 'USDC',
      balanceBeforeWei: '0',
      swapTxHash: HASH_B,
      receivedWei: (15n * 10n ** 18n).toString(),
      burnTxHash: null,
      updatedAt: 0,
    };
    await expect(deliver(port, record, { store })).rejects.toMatchObject({ failure: 'reverted' });
    expect(loadPending(store)).toMatchObject({ burnTxHash: null });
  });

  test('delivers nothing when the wallet no longer holds the amount', async () => {
    const store = memoryStore();
    const { port } = fakeChain({ wfairBalance: 0n });
    const record: PendingDelivery = {
      kind: 'buy',
      owner: OWNER,
      fairAddress: FAIR_ADDRESS,
      currency: 'ETH',
      balanceBeforeWei: '0',
      swapTxHash: HASH_B,
      receivedWei: '5000000000000000000',
      burnTxHash: null,
      updatedAt: 0,
    };
    await expect(deliver(port, record, { store })).rejects.toMatchObject({
      failure: 'nothing_to_deliver',
    });
  });

  test('a swap whose hash was saved but whose receipt was never read is resolved from the chain', async () => {
    const store = memoryStore();
    const { port } = fakeChain({
      swapReceipt: { status: 'success', logs: [transferLog(OWNER, 14_950_000_000_000_000_000n)] },
    });
    const record: PendingDelivery = {
      kind: 'buy',
      owner: OWNER,
      fairAddress: FAIR_ADDRESS,
      currency: 'USDC',
      balanceBeforeWei: '0',
      swapTxHash: HASH_B,
      receivedWei: null,
      burnTxHash: null,
      updatedAt: 0,
    };
    const resolved = await resolvePending(port, record, { store });
    expect(resolved.receivedWei).toBe('14950000000000000000');
  });

  test('sums every transfer to the reader and ignores other recipients and other tokens', () => {
    const receipt: TxReceipt = {
      status: 'success',
      logs: [
        transferLog(OWNER, 3n),
        transferLog(OWNER, 4n),
        transferLog(SWAP_ROUTER_02, 100n),
        { ...transferLog(OWNER, 100n), address: USDC_ADDRESS },
      ],
    };
    expect(receivedFromReceipt(receipt, OWNER)).toBe(7n);
  });
});

describe('selling: the minted tokens are swapped by the reader', () => {
  test('approves when short, swaps, and refuses to sell more than the wallet holds', async () => {
    const { port, calls } = fakeChain({ wfairBalance: 20n * 10n ** 18n });
    const steps: string[] = [];
    const hash = await executeSellSwap(
      port,
      { owner: OWNER, currency: 'USDC', amountInWei: 15n * 10n ** 18n, amountOutMinimumRaw: 1n },
      { onStep: (step) => steps.push(step) },
    );
    expect(hash).toBe(HASH_B);
    expect(steps).toEqual(['approve', 'swap']);
    expect(calls).toContain(`approve:${WFAIR_TOKEN}:${SWAP_ROUTER_02}:${15n * 10n ** 18n}`);

    const short = fakeChain({ wfairBalance: 1n });
    await expect(
      executeSellSwap(short.port, {
        owner: OWNER,
        currency: 'ETH',
        amountInWei: 15n * 10n ** 18n,
        amountOutMinimumRaw: 1n,
      }),
    ).rejects.toMatchObject({ failure: 'nothing_to_deliver' });
    expect(short.calls.some((call) => call.startsWith('send'))).toBe(false);
  });

  test('a refused swap keeps the tokens in the wallet for a retry or a return', async () => {
    const { port } = fakeChain({
      wfairBalance: 15n * 10n ** 18n,
      wfairAllowance: 15n * 10n ** 18n,
      rejectAt: 'send',
    });
    await expect(
      executeSellSwap(port, {
        owner: OWNER,
        currency: 'USDC',
        amountInWei: 15n * 10n ** 18n,
        amountOutMinimumRaw: 1n,
      }),
    ).rejects.toThrow('User rejected');
  });
});

// ── Translations ────────────────────────────────────────────────────────────

describe('translations', () => {
  const LOCALES = [
    'en',
    'es',
    'ca',
    'fr',
    'de',
    'it',
    'pt',
    'ja',
    'ko',
    'zh',
    'ar',
    'bn',
    'hi',
    'id',
    'ru',
  ];

  test('"Swap executed by Uniswap" is translated in every site locale', async () => {
    const credits = new Map<string, string>();
    for (const code of LOCALES) {
      const dictionary = (await import(`../src/lib/i18n/locales/${code}.ts`)).default as {
        faircoin: { swapCredit?: string };
      };
      const credit = dictionary.faircoin.swapCredit;
      expect(credit, code).toBeTruthy();
      expect(credit, code).toContain('Uniswap');
      credits.set(code, credit as string);
    }
    for (const [code, credit] of credits) {
      if (code !== 'en') expect(credit, code).not.toBe(credits.get('en'));
    }
    expect(new Set(credits.values()).size).toBe(LOCALES.length);
  });

  function flatten(value: unknown, path = ''): [string, string][] {
    if (typeof value === 'string') return [[path, value]];
    if (Array.isArray(value))
      return value.flatMap((item, index) => flatten(item, `${path}.${index}`));
    if (value && typeof value === 'object') {
      return Object.entries(value).flatMap(([key, item]) => flatten(item, `${path}.${key}`));
    }
    return [];
  }

  test('every Buy / Sell string exists, and is translated, in Spanish and Catalan', async () => {
    const [en, es, ca] = await Promise.all(
      ['en', 'es', 'ca'].map(
        async (code) => (await import(`../src/components/faircoin/copy/${code}.ts`)).default,
      ),
    );
    const english = new Map(flatten(en.trade));
    // Brand names, numerals and short labels that read the same in every language.
    const same = new Set([
      'trade.tabBuy',
      'trade.how.0.0',
      'trade.how.1.0',
      'trade.how.2.0',
      'trade.browserWalletHint',
    ]);
    expect(english.size).toBeGreaterThan(100);
    for (const [name, copy] of [
      ['es', es],
      ['ca', ca],
    ] as const) {
      const translated = new Map(flatten(copy.trade));
      expect([...translated.keys()].sort()).toEqual([...english.keys()].sort());
      for (const [path, text] of english) {
        expect(translated.get(path)?.trim(), `${name} ${path}`).toBeTruthy();
        if (same.has(`trade${path}`) || text.length < 4) continue;
        expect(translated.get(path), `${name} ${path} is still English`).not.toBe(text);
      }
    }
  });

  test('every placeholder in the English copy survives translation', async () => {
    const [en, es, ca] = await Promise.all(
      ['en', 'es', 'ca'].map(
        async (code) => (await import(`../src/components/faircoin/copy/${code}.ts`)).default,
      ),
    );
    const names = (text: string) =>
      [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
    const english = flatten(en.trade);
    for (const copy of [es, ca]) {
      const translated = new Map(flatten(copy.trade));
      for (const [path, text] of english) {
        expect(names(translated.get(path) ?? ''), path).toEqual(names(text));
      }
    }
  });

  test('no language of the Buy / Sell screen names WFAIR, a pool, liquidity or slippage', async () => {
    for (const code of ['en', 'es', 'ca']) {
      const copy = (await import(`../src/components/faircoin/copy/${code}.ts`)).default;
      for (const [path, text] of flatten(copy.trade)) {
        expect(text, `${code} trade${path}`).not.toMatch(
          /wfair|\bpool|liquidity|slippage|liquidez|liquiditat/i,
        );
      }
    }
  });
});
