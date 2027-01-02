/**
 * React Query bindings for the Buy/Sell screen's reads. Nothing here signs or
 * sends anything; the wallet is only ever asked from `useTradeRunner`.
 */
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  type DepositState,
  type QuoteRequest,
  type SwapLiquidity,
  type SwapQuote,
  TERMINAL_DEPOSIT_STATUSES,
  fetchDepositStatus,
  fetchLiquidity,
  fetchQuote,
  validateFairAddress,
} from '../api/faircoin-swap';
import { looksLikeFairAddress } from '../lib/swap/fair-address';

const LIQUIDITY_REFRESH_MS = 30_000;
const QUOTE_REFRESH_MS = 20_000;
const DEPOSIT_POLL_MS = 5_000;

/** A value that follows `value` only after it has stopped changing for `delayMs`. */
export function useDebounced<T>(value: T, delayMs = 400): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
}

/** What the bridge can fill right now. An error is "unknown", which the gates read as closed. */
export function useSwapLiquidity() {
  return useQuery<SwapLiquidity, Error>({
    queryKey: ['faircoin-swap-liquidity'],
    queryFn: ({ signal }) => fetchLiquidity(signal),
    refetchInterval: LIQUIDITY_REFRESH_MS,
    staleTime: 10_000,
    retry: 1,
  });
}

export function useSwapQuote(request: QuoteRequest | null) {
  return useQuery<SwapQuote, Error>({
    queryKey: ['faircoin-swap-quote', request],
    queryFn: ({ signal }) => {
      if (!request) return Promise.reject(new Error('faircoin-swap: no quote requested'));
      return fetchQuote(request, signal);
    },
    enabled: request !== null,
    refetchInterval: QUOTE_REFRESH_MS,
    staleTime: 0,
    retry: 1,
  });
}

/** The bridge's own check of a FairCoin address, asked once its shape looks right. */
export function useFairAddressCheck(address: string) {
  const text = address.trim();
  return useQuery<boolean, Error>({
    queryKey: ['faircoin-swap-address', text],
    queryFn: ({ signal }) => validateFairAddress(text, signal),
    enabled: looksLikeFairAddress(text),
    staleTime: Number.POSITIVE_INFINITY,
    retry: 1,
  });
}

/** Follows a deposit until the bridge has minted it or given up on it. */
export function useDepositStatus(id: string | null) {
  return useQuery<DepositState, Error>({
    queryKey: ['faircoin-deposit-status', id],
    queryFn: ({ signal }) => {
      if (!id) return Promise.reject(new Error('faircoin-swap: missing deposit id'));
      return fetchDepositStatus(id, signal);
    },
    enabled: id !== null,
    refetchInterval: (query) =>
      query.state.data && TERMINAL_DEPOSIT_STATUSES.has(query.state.data.status)
        ? false
        : DEPOSIT_POLL_MS,
    refetchIntervalInBackground: false,
    staleTime: 0,
    retry: Infinity,
    retryDelay: (attempt) => Math.min(2_000 * 2 ** attempt, 30_000),
  });
}
