export type ConnectFailure = 'no_wallet' | 'cancelled' | 'other';

/** What went wrong connecting, without wagmi's version footers or stack of details. */
export function classifyConnectError(error: Error): ConnectFailure {
  if (error.name === 'ProviderNotFoundError' || /provider not found/i.test(error.message)) {
    return 'no_wallet';
  }
  if (/user rejected|rejected the request|denied/i.test(error.message)) return 'cancelled';
  return 'other';
}
