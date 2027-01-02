/**
 * Local shape check of a FairCoin address, run before the bridge is asked.
 * The burn call carries the address as raw bytes and the contract accepts only
 * 26–35 of them, so a reader learns about a bad one before signing anything.
 */
import { type Hex, stringToBytes, toHex } from 'viem';
import { FAIRCOIN_ADDRESS_BYTES } from '../wfair-contract';

/** Leading F, T or M, then base58: the same pattern the bridge's own schema uses. */
const FAIR_ADDRESS_PATTERN = /^[FTM][a-km-zA-HJ-NP-Z1-9]{19,63}$/;

export function isValidFairAddress(value: string): boolean {
  return FAIR_ADDRESS_PATTERN.test(value);
}

/** The shape check plus the byte length the burn call will accept. */
export function looksLikeFairAddress(value: string): boolean {
  const text = value.trim();
  if (!isValidFairAddress(text)) return false;
  const { length } = stringToBytes(text);
  return length >= FAIRCOIN_ADDRESS_BYTES.min && length <= FAIRCOIN_ADDRESS_BYTES.max;
}

/** The `faircoinAddress` argument of `bridgeBurn`. */
export function fairAddressBytes(address: string): Hex {
  return toHex(stringToBytes(address.trim()));
}
