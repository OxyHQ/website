/**
 * React Query bindings for the bridge deposit endpoints.
 *
 * - `useFaircoinDepositIntent` is a mutation: an address is requested only when
 *   the reader submits the form, never on page load.
 * - `useFaircoinDepositStatus` polls a deposit until it is minted or failed.
 *   A 4xx answer (an unknown ID) is final; a dropped connection is retried.
 */
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  DepositApiError,
  TERMINAL_DEPOSIT_STATUSES,
  getDepositStatus,
  requestDepositIntent,
  type DepositIntentResponse,
  type DepositStatusResponse,
} from '../api/faircoin-deposit';

const POLL_INTERVAL_MS = 5_000;

export function useFaircoinDepositIntent() {
  return useMutation<DepositIntentResponse, Error, string>({
    mutationFn: (baseAddress) => requestDepositIntent(baseAddress),
  });
}

export function useFaircoinDepositStatus(id: string | null) {
  return useQuery<DepositStatusResponse, Error>({
    queryKey: ['faircoin-deposit-status', id],
    queryFn: () => {
      if (!id) return Promise.reject(new Error('faircoin-deposit: missing deposit id'));
      return getDepositStatus(id);
    },
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const data = query.state.data;
      return data && TERMINAL_DEPOSIT_STATUSES.has(data.status) ? false : POLL_INTERVAL_MS;
    },
    refetchIntervalInBackground: false,
    staleTime: 0,
    retry: (failureCount, error) =>
      !(error instanceof DepositApiError && error.status >= 400 && error.status < 500) &&
      failureCount < 1000,
    retryDelay: (attemptIndex) => Math.min(2_000 * 2 ** attemptIndex, 30_000),
  });
}
