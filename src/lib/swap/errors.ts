/** Why a step of a trade stopped, in the handful of ways the screen words differently. */
export type TradeFailure =
  | 'rejected'
  | 'insufficient_funds'
  | 'reverted'
  | 'wrong_network'
  | 'wrong_account'
  | 'nothing_to_deliver'
  | 'unavailable'
  | 'unknown';

export class TradeError extends Error {
  readonly failure: TradeFailure;
  constructor(failure: TradeFailure, message: string = failure) {
    super(message);
    this.name = 'TradeError';
    this.failure = failure;
  }
}

/** Reads the error a wallet or RPC threw. Wallets disagree on wording, so this checks several. */
export function classifyError(error: unknown): TradeFailure {
  if (error instanceof TradeError) return error.failure;
  const text = (() => {
    if (error instanceof Error) {
      const cause = (error as { cause?: unknown }).cause;
      return `${error.name} ${error.message} ${cause instanceof Error ? `${cause.name} ${cause.message}` : ''}`;
    }
    return String(error);
  })().toLowerCase();
  const code = (error as { code?: unknown } | null)?.code;
  if (
    code === 4001 ||
    code === 'ACTION_REJECTED' ||
    /user rejected|user denied|rejected the request|request rejected|denied transaction|cancell?ed/.test(
      text,
    )
  ) {
    return 'rejected';
  }
  if (/insufficient funds|exceeds the balance|insufficientfunds/.test(text)) {
    return 'insufficient_funds';
  }
  if (/chain mismatch|wrong network|chainmismatch|switch.*chain/.test(text)) return 'wrong_network';
  if (/revert|execution reverted|too little received|transaction too old/.test(text)) {
    return 'reverted';
  }
  return 'unknown';
}
