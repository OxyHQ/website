import type { TradeFailure } from '../../../lib/swap/errors';
import type { FairCoinCopy } from '../copy';

type TradeCopy = FairCoinCopy['trade'];

/** A failed step as a sentence. `afterSwap` means the purchase itself is done and safe. */
export function failureMessage(failure: TradeFailure, trade: TradeCopy, afterSwap = false): string {
  switch (failure) {
    case 'rejected':
      return afterSwap ? trade.errRejectedAfter : trade.errRejected;
    case 'insufficient_funds':
      return trade.errFunds;
    case 'reverted':
    case 'unavailable':
      return trade.errReverted;
    case 'wrong_account':
      return trade.errAccount;
    case 'nothing_to_deliver':
      return trade.errNothing;
    case 'wrong_network':
      return trade.errNetwork;
    default:
      return trade.errUnknown;
  }
}
