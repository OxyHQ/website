import { RiInformationLine } from '@oxy.so/bloom/icons/RiInformationLine';
import { useFairCoinCopy } from '../copy';

/**
 * The bridge's minimum deposit, stated where a reader is told to deposit, so it
 * is read before FAIR is sent. It states the minimum and what a smaller deposit
 * does; it says nothing about what happens to the FAIR afterwards.
 */
export default function DepositMinimum({ className = '' }: { className?: string }) {
  const { bridge } = useFairCoinCopy();
  return (
    <aside className={`bridge-minimum ${className}`.trim()} aria-label={bridge.minimumTitle}>
      <RiInformationLine width={22} height={22} fill="currentColor" aria-hidden />
      <div>
        <strong>{bridge.minimumTitle}</strong>
        <p>{bridge.minimumBody}</p>
      </div>
    </aside>
  );
}
