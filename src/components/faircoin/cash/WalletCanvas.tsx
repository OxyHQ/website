import { useEffect, useRef, useState, type RefObject, type ReactNode } from 'react';
import { WalletHome, WalletNavigation } from './FairWalletDemoScreens';
import '../../../styles/faircoin-theme.css';
import './fairwallet-demo.css';

/** Preserve FAIRWallet’s original 390pt layout at any handset width. */
export default function WalletCanvas({
  viewport,
  activity = true,
  children,
}: {
  viewport?: RefObject<HTMLDivElement | null>;
  activity?: boolean;
  children?: ReactNode;
}) {
  const local = useRef<HTMLDivElement>(null);
  const inner = viewport ?? local;
  const [frame, setFrame] = useState({ scale: 1, height: 788 });
  useEffect(() => {
    const element = inner.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0) setFrame({ scale: width / 390, height: (height * 390) / width });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [inner]);
  return (
    <div ref={inner} className="relative min-h-0 flex-1 overflow-hidden">
      <div
        className="fairwallet-demo absolute top-0 left-0 flex w-[390px] origin-top-left flex-col bg-background text-foreground"
        style={{ height: frame.height, transform: `scale(${frame.scale})` }}
      >
        <div className="min-h-0 flex-1 overflow-hidden">
          <WalletHome activity={activity} />
        </div>
        <WalletNavigation />
        {children}
      </div>
    </div>
  );
}
