/**
 * Runs the signed steps of a trade against a `ChainPort`.
 *
 * The port is the only thing that touches a wallet or a node, so this module is
 * plain async logic: the screen gives it a wagmi-backed port, the tests a fake
 * one. Each function records progress in the pending store before and after a
 * signature, so a trade can be resumed from whichever step was last confirmed.
 */
import { type Address, type Hex, decodeEventLog } from 'viem';
import { deadlineFrom, wholeSatWei } from './amounts';
import { buildBuyTransaction, buildSellTransaction } from './calldata';
import {
  ERC20_ABI,
  type PayCurrency,
  SWAP_DEADLINE_SECONDS,
  SWAP_ROUTER_02,
  USDC_ADDRESS,
  WFAIR_TOKEN,
} from './config';
import { TradeError } from './errors';
import { fairAddressBytes } from './fair-address';
import { type KeyValueStore, type PendingDelivery, clearPending, savePending } from './pending';

export interface ReceiptLog {
  address: Address;
  data: Hex;
  topics: readonly Hex[];
}

export interface TxReceipt {
  status: 'success' | 'reverted';
  logs: readonly ReceiptLog[];
}

export interface ChainPort {
  /** Makes sure the wallet is on Base, asking it to switch if not. */
  ensureBase(): Promise<void>;
  allowance(token: Address, owner: Address, spender: Address): Promise<bigint>;
  balanceOf(token: Address, owner: Address): Promise<bigint>;
  approve(token: Address, spender: Address, amount: bigint): Promise<Hex>;
  send(tx: { to: Address; data: Hex; value: bigint }): Promise<Hex>;
  burn(amountWei: bigint, fairAddressHex: Hex): Promise<Hex>;
  waitForReceipt(hash: Hex): Promise<TxReceipt>;
}

export type TradeStep = 'approve' | 'swap' | 'burn';

export interface StepHooks {
  /** A step has started; the reader's wallet is about to prompt. */
  onStep?: (step: TradeStep) => void;
  /** The pending record changed; the screen mirrors it. */
  onPending?: (pending: PendingDelivery) => void;
  now?: () => number;
  /** Where the pending record is kept; the browser's local storage when omitted. */
  store?: KeyValueStore | null;
}

function save(hooks: StepHooks, pending: PendingDelivery): void {
  if (hooks.store === undefined) savePending(pending);
  else savePending(pending, hooks.store);
}

function clear(hooks: StepHooks): void {
  if (hooks.store === undefined) clearPending();
  else clearPending(hooks.store);
}

async function confirmed(port: ChainPort, hash: Hex): Promise<TxReceipt> {
  const receipt = await port.waitForReceipt(hash);
  if (receipt.status !== 'success') throw new TradeError('reverted');
  return receipt;
}

/** Approves the router to spend `amount` of `token` unless it already may. */
async function ensureAllowance(
  port: ChainPort,
  token: Address,
  owner: Address,
  amount: bigint,
  hooks: StepHooks,
): Promise<void> {
  if ((await port.allowance(token, owner, SWAP_ROUTER_02)) >= amount) return;
  hooks.onStep?.('approve');
  await confirmed(port, await port.approve(token, SWAP_ROUTER_02, amount));
}

/** The Base token a swap receipt delivered to `owner`, summed from its Transfer logs. */
export function receivedFromReceipt(receipt: TxReceipt, owner: Address): bigint {
  let total = 0n;
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== WFAIR_TOKEN.toLowerCase()) continue;
    try {
      const event = decodeEventLog({
        abi: ERC20_ABI,
        eventName: 'Transfer',
        data: log.data,
        topics: log.topics as [Hex, ...Hex[]],
      });
      if (event.args.to.toLowerCase() === owner.toLowerCase()) total += event.args.value;
    } catch {
      // Not a Transfer; skip it.
    }
  }
  return total;
}

export interface BuyParameters {
  owner: Address;
  fairAddress: string;
  currency: PayCurrency;
  amountInRaw: bigint;
  amountOutMinimumRaw: bigint;
}

/**
 * Pays with the reader's own USDC or ETH and leaves the bought amount in their wallet.
 * Returns the pending record, with the amount received, ready for `deliver`.
 */
export async function executeBuy(
  port: ChainPort,
  params: BuyParameters,
  hooks: StepHooks = {},
): Promise<PendingDelivery> {
  const { owner, currency, amountInRaw } = params;
  await port.ensureBase();
  const now = hooks.now ?? Date.now;

  let pending: PendingDelivery = {
    kind: 'buy',
    owner,
    fairAddress: params.fairAddress,
    currency,
    balanceBeforeWei: (await port.balanceOf(WFAIR_TOKEN, owner)).toString(),
    swapTxHash: null,
    receivedWei: null,
    burnTxHash: null,
    updatedAt: now(),
  };
  const update = (next: Partial<PendingDelivery>) => {
    pending = { ...pending, ...next, updatedAt: now() };
    save(hooks, pending);
    hooks.onPending?.(pending);
  };
  update({});

  try {
    if (currency === 'USDC') await ensureAllowance(port, USDC_ADDRESS, owner, amountInRaw, hooks);
    hooks.onStep?.('swap');
    const tx = buildBuyTransaction({
      currency,
      recipient: owner,
      amountInRaw,
      amountOutMinimumRaw: params.amountOutMinimumRaw,
      deadline: deadlineFrom(now(), SWAP_DEADLINE_SECONDS),
    });
    const swapTxHash = await port.send(tx);
    update({ swapTxHash });
    const receipt = await confirmed(port, swapTxHash);
    let receivedWei = receivedFromReceipt(receipt, owner);
    if (receivedWei === 0n) {
      const after = await port.balanceOf(WFAIR_TOKEN, owner);
      const before = BigInt(pending.balanceBeforeWei);
      receivedWei = after > before ? after - before : 0n;
    }
    // A swap that confirmed but shows no tokens may be a node that is a block behind: keep the
    // record, so the next visit can read the balance again, rather than declaring it empty.
    if (receivedWei === 0n) throw new TradeError('unknown', 'The swap delivered nothing yet');
    update({ receivedWei: receivedWei.toString() });
    return pending;
  } catch (error) {
    // Nothing was spent unless a swap confirmed: a refused prompt or a reverted swap leaves nothing to resume.
    const reverted = error instanceof TradeError && error.failure === 'reverted';
    if (pending.swapTxHash === null || reverted) clear(hooks);
    throw error;
  }
}

/**
 * Works out what a saved purchase received when the page was closed between
 * signing the swap and reading its receipt.
 */
export async function resolvePending(
  port: ChainPort,
  pending: PendingDelivery,
  hooks: StepHooks = {},
): Promise<PendingDelivery> {
  if (pending.receivedWei !== null || pending.kind === 'return') return pending;
  await port.ensureBase();
  let receivedWei = 0n;
  if (pending.swapTxHash) {
    const receipt = await port.waitForReceipt(pending.swapTxHash);
    if (receipt.status !== 'success') {
      clear(hooks);
      throw new TradeError('reverted');
    }
    receivedWei = receivedFromReceipt(receipt, pending.owner);
  }
  if (receivedWei === 0n) {
    const balance = await port.balanceOf(WFAIR_TOKEN, pending.owner);
    const before = BigInt(pending.balanceBeforeWei);
    receivedWei = balance > before ? balance - before : 0n;
  }
  if (receivedWei === 0n) {
    clear(hooks);
    throw new TradeError('reverted', 'The swap delivered nothing');
  }
  const next = {
    ...pending,
    receivedWei: receivedWei.toString(),
    updatedAt: (hooks.now ?? Date.now)(),
  };
  save(hooks, next);
  hooks.onPending?.(next);
  return next;
}

/**
 * Sends the bought (or returned) amount on to the reader's FairCoin address:
 * the second signature. Only whole satoshis are sent; finer dust stays in the wallet.
 */
export async function deliver(
  port: ChainPort,
  pending: PendingDelivery,
  hooks: StepHooks = {},
): Promise<PendingDelivery> {
  if (pending.burnTxHash) return pending;
  if (pending.receivedWei === null) throw new TradeError('unknown', 'Nothing to deliver yet');
  await port.ensureBase();
  const balance = await port.balanceOf(WFAIR_TOKEN, pending.owner);
  const wanted = BigInt(pending.receivedWei);
  const amount = wholeSatWei(wanted < balance ? wanted : balance);
  if (amount <= 0n) throw new TradeError('nothing_to_deliver');

  hooks.onStep?.('burn');
  const burnTxHash = await port.burn(amount, fairAddressBytes(pending.fairAddress));
  const next = { ...pending, burnTxHash, updatedAt: (hooks.now ?? Date.now)() };
  save(hooks, next);
  hooks.onPending?.(next);
  try {
    await confirmed(port, burnTxHash);
  } catch (error) {
    // A reverted burn released nothing: forget its hash so the reader can sign it again.
    if (error instanceof TradeError && error.failure === 'reverted') {
      save(hooks, { ...next, burnTxHash: null });
    }
    throw error;
  }
  return next;
}

export interface SellSwapParameters {
  owner: Address;
  currency: PayCurrency;
  /** What the bridge minted to the reader, in the Base token's 18 decimals. */
  amountInWei: bigint;
  amountOutMinimumRaw: bigint;
}

/** Sells the minted amount for the reader's USDC or ETH. Returns the swap's hash. */
export async function executeSellSwap(
  port: ChainPort,
  params: SellSwapParameters,
  hooks: StepHooks = {},
): Promise<Hex> {
  const { owner, currency, amountInWei } = params;
  await port.ensureBase();
  const balance = await port.balanceOf(WFAIR_TOKEN, owner);
  // Less than was minted means the swap already went through, in an earlier visit.
  if (balance < amountInWei) throw new TradeError('nothing_to_deliver');
  await ensureAllowance(port, WFAIR_TOKEN, owner, amountInWei, hooks);
  hooks.onStep?.('swap');
  const now = hooks.now ?? Date.now;
  const hash = await port.send(
    buildSellTransaction({
      currency,
      recipient: owner,
      amountInRaw: amountInWei,
      amountOutMinimumRaw: params.amountOutMinimumRaw,
      deadline: deadlineFrom(now(), SWAP_DEADLINE_SECONDS),
    }),
  );
  await confirmed(port, hash);
  return hash;
}
