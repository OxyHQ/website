/**
 * The wagmi-backed `ChainPort`: every call here is either a read from Base or a
 * request the reader's own wallet shows them and signs. Nothing is sent from a server.
 */
import type { Address, Hex } from 'viem';
import type { Config } from 'wagmi';
import {
  getAccount,
  readContract,
  sendTransaction,
  switchChain,
  waitForTransactionReceipt,
  writeContract,
} from 'wagmi/actions';
import { WFAIR_ABI, WFAIR_ADDRESS } from '../wfair-contract';
import { BASE_CHAIN_ID, ERC20_ABI } from './config';
import { TradeError } from './errors';
import type { ChainPort } from './executor';

export function createWagmiPort(config: Config, owner: Address): ChainPort {
  return {
    async ensureBase() {
      const account = getAccount(config);
      if (account.address?.toLowerCase() !== owner.toLowerCase()) {
        throw new TradeError('wrong_account');
      }
      if (account.chainId !== BASE_CHAIN_ID) {
        await switchChain(config, { chainId: BASE_CHAIN_ID });
      }
    },
    allowance: (token, holder, spender) =>
      readContract(config, {
        address: token,
        abi: ERC20_ABI,
        functionName: 'allowance',
        args: [holder, spender],
        chainId: BASE_CHAIN_ID,
      }),
    balanceOf: (token, holder) =>
      readContract(config, {
        address: token,
        abi: ERC20_ABI,
        functionName: 'balanceOf',
        args: [holder],
        chainId: BASE_CHAIN_ID,
      }),
    approve: (token, spender, amount) =>
      writeContract(config, {
        address: token,
        abi: ERC20_ABI,
        functionName: 'approve',
        args: [spender, amount],
        chainId: BASE_CHAIN_ID,
        account: owner,
      }),
    send: ({ to, data, value }) =>
      sendTransaction(config, {
        to,
        data,
        value,
        chainId: BASE_CHAIN_ID,
        account: owner,
      }),
    burn: (amountWei, fairAddressHex) =>
      writeContract(config, {
        address: WFAIR_ADDRESS,
        abi: WFAIR_ABI,
        functionName: 'bridgeBurn',
        args: [amountWei, fairAddressHex],
        chainId: BASE_CHAIN_ID,
        account: owner,
      }),
    async waitForReceipt(hash: Hex) {
      const receipt = await waitForTransactionReceipt(config, { hash, chainId: BASE_CHAIN_ID });
      return {
        status: receipt.status,
        logs: receipt.logs.map((log) => ({
          address: log.address,
          data: log.data,
          topics: log.topics,
        })),
      };
    },
  };
}
