export const NO_BROWSER_WALLET_MESSAGE =
  'No browser wallet found. Install a wallet extension such as MetaMask, or connect with Coinbase Wallet instead.';

/**
 * A connection failure as a sentence for the reader. wagmi and viem errors end
 * in `Version: @wagmi/core@x.y.z` and can carry a stack of details: none of that
 * is for the person connecting.
 */
export function describeConnectError(err: Error): string {
  if (err.name === 'ProviderNotFoundError' || /provider not found/i.test(err.message)) {
    return NO_BROWSER_WALLET_MESSAGE;
  }
  if (/user rejected|rejected the request|denied/i.test(err.message)) {
    return 'You cancelled the connection in your wallet.';
  }
  const firstLine = err.message.split('\n')[0]?.trim() ?? '';
  return firstLine.length > 0 && !/Version:\s*\S+@/.test(firstLine)
    ? firstLine
    : 'Could not connect to your wallet. Try again or pick another wallet.';
}
