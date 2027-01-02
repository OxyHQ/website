import { useState } from 'react';
import type { Address } from 'viem';
import { useReadContract } from 'wagmi';
import { useFairAddressCheck } from '../../../hooks/use-faircoin-swap';
import { claimableWei, formatFair, weiToSats } from '../../../lib/swap/amounts';
import { BASE_CHAIN_ID, ERC20_ABI, WFAIR_TOKEN } from '../../../lib/swap/config';
import { looksLikeFairAddress } from '../../../lib/swap/fair-address';
import { useFairCoinCopy } from '../copy';
import { fill } from './format';
import { Notice, PrimaryButton, SecondaryButton } from './parts';

const BALANCE_REFRESH_MS = 15_000;

/**
 * FAIR that is already in the connected wallet, waiting to be sent to a FairCoin
 * address: a deposit that was minted to it, or a purchase finished elsewhere. Shown
 * only while it holds at least one satoshi, and it runs the same signed delivery a
 * purchase ends with.
 */
export default function ClaimNotice({
  owner,
  onReceive,
}: {
  owner: Address;
  onReceive: (fairAddress: string, amountWei: bigint) => void;
}) {
  const { trade } = useFairCoinCopy();
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState('');
  const balance = useReadContract({
    address: WFAIR_TOKEN,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: [owner],
    chainId: BASE_CHAIN_ID,
    query: { refetchInterval: BALANCE_REFRESH_MS },
  });
  const amountWei = claimableWei(balance.data ?? 0n);
  const text = address.trim();
  const check = useFairAddressCheck(text);
  const ready = looksLikeFairAddress(text) && check.data === true;

  if (amountWei <= 0n) return null;

  return (
    <Notice
      tone="info"
      role="status"
      title={fill(trade.claimNotice, { amount: formatFair(weiToSats(amountWei)) })}
    >
      {open ? (
        <form
          className="mt-3 flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (ready) onReceive(text, amountWei);
          }}
        >
          <p className="text-sm text-muted-foreground">{trade.claimBody}</p>
          <label htmlFor="claim-address" className="sr-only">
            {trade.sendTo}
          </label>
          <input
            id="claim-address"
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder={trade.addressPlaceholder}
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            className="w-full rounded-xl border border-border bg-popover/60 px-3 py-2.5 font-mono text-sm focus:border-primary focus:outline-none"
          />
          {text.length > 0 && !ready ? (
            <p role="status" className="text-xs font-medium text-error-text">
              {!looksLikeFairAddress(text)
                ? trade.addressInvalid
                : check.isPending
                  ? trade.addressChecking
                  : check.isError
                    ? trade.addressUnchecked
                    : trade.addressRejected}
            </p>
          ) : null}
          <PrimaryButton type="submit" disabled={!ready}>
            {trade.claimConfirm}
          </PrimaryButton>
          <SecondaryButton type="button" onClick={() => setOpen(false)}>
            {trade.cancel}
          </SecondaryButton>
        </form>
      ) : (
        <div className="mt-3">
          <SecondaryButton type="button" onClick={() => setOpen(true)}>
            {trade.claimButton}
          </SecondaryButton>
        </div>
      )}
    </Notice>
  );
}
