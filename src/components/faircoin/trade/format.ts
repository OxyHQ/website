import type { PayCurrency } from '../../../lib/swap/config';
import { formatAmount } from '../../../lib/swap/amounts';

/** Fills `{name}` placeholders in a copy string. */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

export function shortAddress(address: string): string {
  return address.length <= 14 ? address : `${address.slice(0, 6)}…${address.slice(-4)}`;
}

/** USDC to the cent, ETH to six places: enough to read, never rounded up. */
export function formatPayout(raw: bigint, currency: PayCurrency): string {
  return currency === 'USDC' ? formatAmount(raw, 6, 2) : formatAmount(raw, 18, 6);
}
