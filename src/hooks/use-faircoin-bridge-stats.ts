import { useQuery } from '@tanstack/react-query';
import {
  type ServedBridgeReserves,
  parseServedBridgeReserves,
  rawAmount,
} from '../../server/contracts/faircoinBridge';
import { apiFetch } from '../api/client';

export type { ServedBridgeReserves };

export function formatBridgeAmount(raw: string, decimals: 8 | 18, locale: string): string {
  if (!rawAmount.test(raw)) return '—';
  // Intl takes decimal strings directly. Converting wei to Number first loses digits.
  const amount = `${raw}e-${decimals}` as `${number}`;
  return new Intl.NumberFormat(locale, { maximumFractionDigits: decimals }).format(amount);
}

/**
 * Throws when there is no usable reading, so the query keeps the last good one
 * it holds and reports the failure, instead of replacing it with nothing.
 */
export async function fetchBridgeReserves(signal: AbortSignal): Promise<ServedBridgeReserves> {
  const body = await apiFetch('/faircoin/bridge/reserves', {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
  });
  const reserves = parseServedBridgeReserves(body);
  if (!reserves) throw new Error('Unusable bridge reserves response');
  return reserves;
}

export function useBridgeReserves() {
  return useQuery({
    queryKey: ['faircoin-bridge-reserves'],
    queryFn: ({ signal }) => fetchBridgeReserves(signal),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    staleTime: 15_000,
    retry: 1,
  });
}
