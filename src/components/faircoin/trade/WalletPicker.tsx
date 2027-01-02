import { useState } from 'react';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { RiWallet3Line } from '@oxy.so/bloom/icons/RiWallet3Line';
import { useConnect } from 'wagmi';
import { BASE_CHAIN_ID } from '../../../lib/swap/config';
import { useFairCoinCopy } from '../copy';
import { classifyConnectError } from './connect';
import { Notice, Spinner } from './parts';
import { useHasInjectedWallet } from './useHasInjectedWallet';

const BROWSER_WALLET_INSTALL_URL = 'https://metamask.io/download/';

/** The wallets the reader can connect, one tap each. Shown only after they ask to connect. */
export default function WalletPicker() {
  const { trade } = useFairCoinCopy();
  const { connectors, connect, isPending, error } = useConnect();
  const [chosen, setChosen] = useState<string | null>(null);
  const [missingWallet, setMissingWallet] = useState(false);
  const hasInjectedWallet = useHasInjectedWallet();

  const failure = missingWallet ? 'no_wallet' : error ? classifyConnectError(error) : null;

  const label = (name: string, id: string) =>
    id === 'walletConnect'
      ? 'WalletConnect'
      : id === 'coinbaseWallet' || id === 'coinbaseWalletSDK'
        ? 'Coinbase Wallet'
        : id === 'injected'
          ? name === 'Injected'
            ? trade.browserWallet
            : name
          : name;
  const hint = (id: string) =>
    id === 'walletConnect'
      ? trade.walletConnectHint
      : id === 'coinbaseWallet' || id === 'coinbaseWalletSDK'
        ? trade.coinbaseHint
        : id === 'injected'
          ? trade.browserWalletHint
          : trade.otherWalletHint;

  return (
    <div className="flex flex-col gap-2.5" role="group" aria-label={trade.chooseWallet}>
      <p className="text-center text-sm text-muted-foreground">{trade.chooseWallet}</p>
      {connectors.map((connector) => {
        const pending = isPending && chosen === connector.uid;
        const unavailable = connector.id === 'injected' && !hasInjectedWallet;
        return (
          <button
            key={connector.uid}
            type="button"
            disabled={isPending}
            onClick={() => {
              setChosen(connector.uid);
              // Check again at click time: a wallet can finish injecting after render.
              if (connector.id === 'injected' && !(window as { ethereum?: unknown }).ethereum) {
                setMissingWallet(true);
                return;
              }
              setMissingWallet(false);
              connect({ connector, chainId: BASE_CHAIN_ID });
            }}
            className={`flex min-h-14 items-center justify-between rounded-2xl border border-border bg-background px-4 text-left transition-colors hover:border-primary/50 disabled:cursor-not-allowed disabled:opacity-60 ${unavailable ? 'opacity-70' : ''}`}
          >
            <span className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary"
              >
                <RiWallet3Line width={16} height={16} fill="currentColor" />
              </span>
              <span className="flex flex-col">
                <span className="text-sm font-semibold">{label(connector.name, connector.id)}</span>
                <span className="text-xs text-muted-foreground">
                  {unavailable ? trade.notDetected : hint(connector.id)}
                </span>
              </span>
            </span>
            {pending ? (
              <Spinner />
            ) : (
              <span aria-hidden="true" className="inline-flex text-muted-foreground">
                <RiArrowRightLine width={16} height={16} fill="currentColor" />
              </span>
            )}
          </button>
        );
      })}
      {failure ? (
        <Notice tone="error">
          {failure === 'no_wallet' ? (
            <>
              {trade.noBrowserWallet}{' '}
              <a
                href={BROWSER_WALLET_INSTALL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium underline underline-offset-2"
              >
                {trade.getBrowserWallet}
              </a>
            </>
          ) : failure === 'cancelled' ? (
            trade.connectCancelled
          ) : (
            trade.connectFailed
          )}
        </Notice>
      ) : null}
    </div>
  );
}
