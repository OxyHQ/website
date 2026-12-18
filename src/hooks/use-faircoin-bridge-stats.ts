import { useQuery } from '@tanstack/react-query';
import {
  type BridgeReserves,
  parseBridgeReserves,
  rawAmount,
} from '../../server/contracts/faircoinBridge';
import { apiFetch, errorStatus } from '../api/client';

export type { BridgeReserves };

export function formatBridgeAmount(raw: string, decimals: 8 | 18, locale: string): string {
  if (!rawAmount.test(raw)) return '—';
  // Intl takes decimal strings directly. Converting wei to Number first loses digits.
  const amount = `${raw}e-${decimals}` as `${number}`;
  return new Intl.NumberFormat(locale, { maximumFractionDigits: decimals }).format(amount);
}

export async function fetchBridgeReserves(signal: AbortSignal): Promise<BridgeReserves | null> {
  try {
    const snapshot = await apiFetch('/faircoin/bridge/reserves', {
      signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    });
    return parseBridgeReserves(snapshot);
  } catch (error) {
    if (errorStatus(error) === 503) return null; // No usable snapshot yet.
    throw error;
  }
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
