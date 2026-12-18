import { useEffect, useRef, useState, type Ref } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { useTranslation } from '../../../lib/i18n';
import { PhoneFrame } from '../../brand/PhoneFrame';
import { WalletLock, WalletPockets, WalletSendSheet } from './FairWalletDemoScreens';
import WalletCanvas from './WalletCanvas';

export type PhoneScreen = 'wallet' | 'send' | 'pockets' | 'security';

/** Faithful NativeWind-to-DOM preview of FAIRWallet, using sample data only.
 * Keep the original app's 390pt layout; scale the entire canvas, not its individual
 * fonts/spacings. This preserves the same proportions in every landing section.
 */
export default function LandingPhone({
  screen = 'wallet',
  phoneRef,
  paused = false,
}: {
  screen?: PhoneScreen;
  phoneRef?: Ref<HTMLDivElement>;
  paused?: boolean;
}) {
  const { t } = useTranslation();
  const inner = useRef<HTMLDivElement>(null);
  const visible = useInView(inner, { amount: 0.65 });
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    if (!visible || reduce || paused || (screen !== 'wallet' && screen !== 'security')) return;
    const timer = window.setInterval(
      () => setPhase((p) => (p + 1) % (screen === 'security' ? 7 : 3)),
      screen === 'security' ? 650 : 5200,
    );
    return () => window.clearInterval(timer);
  }, [visible, reduce, paused, screen]);
  const send = screen === 'send' || (screen === 'wallet' && phase === 2);
  return (
    <PhoneFrame
      ref={phoneRef}
      data-faircoin-phone={screen}
      aria-hidden="true"
      className="fairwallet-app-demo"
      screenClassName="flex flex-col bg-background text-start text-foreground"
      statusLabel={t('faircoinDemo.demoBadge')}
    >
      <WalletCanvas viewport={inner} activity={phase !== 1 || screen !== 'wallet'}>
        {screen === 'pockets' && <WalletPockets />}
        {screen === 'security' && <WalletLock filled={reduce || paused ? 3 : phase} />}
        <AnimatePresence initial={false}>
          {send && (
            <motion.div
              key="send"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce || paused ? 0 : 0.2 }}
              className="absolute inset-0 bg-background/55"
            >
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ duration: reduce || paused ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-x-0 bottom-0 rounded-t-[28px] bg-card pb-4 shadow-xl"
              >
                <WalletSendSheet />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </WalletCanvas>
    </PhoneFrame>
  );
}
