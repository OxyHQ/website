/**
 * TradeApp — the one-screen Buy / Sell card.
 *
 * Choose Buy or Sell, enter an amount, see what you get, press one button.
 * Everything that moves money is signed by the reader's own wallet; Oxy never
 * receives their USDC or ETH, and never buys or sells FAIR itself. The bridge
 * only swaps FAIR and its Base token one for one.
 *
 *   Buy   own wallet → Uniswap swap → (same screen) own wallet → bridge → FAIR
 *   Sell  FAIR → deposit address → bridge mints → own wallet → Uniswap swap
 */
import { useState } from 'react';
import { RiLogoutBoxRLine } from '@oxy.so/bloom/icons/RiLogoutBoxRLine';
import { useAccount, useDisconnect } from 'wagmi';
import { useSwapLiquidity } from '../../../hooks/use-faircoin-swap';
import { useTranslation } from '../../../lib/i18n';
import { fc } from '../../../lib/faircoin-links';
import { Link } from '../../../lib/navigation';
import { useFairCoinCopy } from '../copy';
import DeliveryProgress from './DeliveryProgress';
import { Segmented } from './parts';
import SaleProgress from './SaleProgress';
import { shortAddress } from './format';
import TradeShell from './TradeShell';
import { BuyForm, SellForm } from './TradeForms';
import { useBuyDraft, useSellDraft } from './useDrafts';
import { useTradeRunner } from './useTradeRunner';
import WalletPicker from './WalletPicker';

type Mode = 'buy' | 'sell';

export default function TradeApp() {
  const { trade } = useFairCoinCopy();
  const { t } = useTranslation();
  const account = useAccount();
  const { disconnect } = useDisconnect();
  const liquidity = useSwapLiquidity();
  const runner = useTradeRunner();
  const { run } = runner;

  const [mode, setMode] = useState<Mode>('buy');
  const [picking, setPicking] = useState(false);
  const buyDraft = useBuyDraft();
  const sellDraft = useSellDraft();

  const owner = account.isConnected ? account.address : undefined;
  const formProps = {
    owner,
    liquidity: liquidity.data,
    liquidityPending: liquidity.isPending,
    startFailure: runner.failure,
    onConnect: () => setPicking(true),
  };

  return (
    <TradeShell
      footnote={
        <Link
          to={fc('/unwrap/')}
          className="text-primary-foreground/70 underline-offset-4 hover:text-primary-foreground hover:underline"
        >
          {trade.unwrapLink}
        </Link>
      }
    >
      <div className="flex flex-col gap-5">
        {run === null ? (
          <Segmented
            label={trade.choose}
            value={mode}
            onChange={(next) => {
              runner.dismissFailure();
              setMode(next);
            }}
            options={[
              { value: 'buy', label: trade.tabBuy },
              { value: 'sell', label: trade.tabSell },
            ]}
          />
        ) : null}

        {owner ? (
          <div className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
            <span aria-hidden="true" className="size-2 rounded-full bg-success" />
            <span>
              {trade.connected} · <span className="font-mono">{shortAddress(owner)}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setPicking(false);
                disconnect();
              }}
              aria-label={trade.disconnect}
              className="flex size-8 items-center justify-center rounded-full transition-colors hover:bg-foreground/10 hover:text-foreground"
            >
              <RiLogoutBoxRLine width={14} height={14} fill="currentColor" />
            </button>
          </div>
        ) : null}

        {run === null ? (
          mode === 'buy' ? (
            <BuyForm
              {...formProps}
              draft={buyDraft}
              onSubmit={(input) => {
                if (owner) void runner.startBuy({ owner, ...input });
              }}
            />
          ) : (
            <SellForm
              {...formProps}
              draft={sellDraft}
              onSubmit={(input) => {
                if (owner) void runner.startSell({ owner, ...input });
              }}
            />
          )
        ) : run.kind === 'sell' ? (
          <SaleProgress
            run={run}
            minSats={liquidity.data?.minDepositFairSats ?? null}
            onMinted={(mintedWei) => void runner.sellMinted(run, mintedWei)}
            onRetry={() => run.mintedWei !== null && void runner.sellMinted(run, run.mintedWei)}
            onReturn={(address) => void runner.returnFair(run, address)}
            onReset={runner.reset}
          />
        ) : (
          <DeliveryProgress
            run={run}
            onFinish={() => run.pending && void runner.finishDelivery(run.pending)}
            onReset={runner.reset}
          />
        )}

        {run === null && picking && !owner ? <WalletPicker /> : null}

        <p className="text-center text-xs text-muted-foreground">{t('faircoin.swapCredit')}</p>
      </div>
    </TradeShell>
  );
}
