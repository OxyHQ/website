import { Button } from '@oxy.so/bloom/button';
import { useEffect, useId, useRef, useState } from 'react';
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import { RiQrCodeLine } from '@oxy.so/bloom/icons/RiQrCodeLine';
import { RiSearchLine } from '@oxy.so/bloom/icons/RiSearchLine';
import { RiLockLine } from '@oxy.so/bloom/icons/RiLockLine';
import { RiCheckLine } from '@oxy.so/bloom/icons/RiCheckLine';
import { RiKey2Line } from '@oxy.so/bloom/icons/RiKey2Line';
import { RiPauseFill } from '@oxy.so/bloom/icons/RiPauseFill';
import { RiPlayFill } from '@oxy.so/bloom/icons/RiPlayFill';
import { usePrefersReducedMotion } from '@oxy.so/bloom/hooks';
import { useTranslation } from '../../../lib/i18n';
import { FILL_BOX } from '../../ui/iconBox';

export type WalletScene =
  | 'send'
  | 'activity'
  | 'receive'
  | 'pockets'
  | 'lock'
  | 'review'
  | 'recovery'
  | 'unlock'
  | 'balance'
  | 'bridge';

/** Sample people; the note and day are dictionary keys under `faircoinDemo`. */
const FRIENDS = [
  ['Alex Morgan', 'noteLunch', '− 12.50', 'today'],
  ['Jamie Chen', 'noteGarden', '+ 31.21', 'today'],
  ['Noah Rivera', 'noteRent', '− 83.81', 'yesterday'],
  ['Maya Brooks', 'noteGroceries', '+ 35.00', 'yesterday'],
  ['Lou Williams', 'notePlans', '+ 49.41', 'monday'],
] as const;

function Avatar({ person = 0, className = '' }: { person?: number; className?: string }) {
  return (
    <span
      className={`block shrink-0 rounded-full bg-cover ${className}`}
      style={{
        backgroundImage: 'url(/faircoin/wallet/friends.webp)',
        backgroundSize: '300% 200%',
        backgroundPosition: `${(person % 3) * 50}% ${Math.floor(person / 3) * 100}%`,
      }}
    />
  );
}
function CoinMark({ className = '' }: { className?: string }) {
  return (
    <span
      className={`block bg-current [mask-image:url('/images/apps/faircoin.svg')] [mask-size:contain] [mask-repeat:no-repeat] [mask-position:center] ${className}`}
    />
  );
}
function StatusBar() {
  return (
    <div className="flex justify-between px-[12%] pt-[5%] text-[4.3cqw] font-semibold">
      <span>9:41</span>
      <span>▂▄▆ ▰</span>
    </div>
  );
}
/** The reference uses soft, grainy fields of colour, not hard diagonal stripes. */
function SoftBackdrop() {
  const grainId = useId();
  return (
    <div className="faircoin-editorial-green absolute inset-0 overflow-hidden bg-ring">
      <div className="absolute -left-[14%] -top-[30%] h-[80%] w-[90%] -rotate-45 rounded-full bg-[color-mix(in_srgb,var(--ring)_30%,var(--primary-foreground))] blur-[7cqw]" />
      <div className="faircoin-editorial absolute -right-[20%] -top-[25%] h-[95%] w-[100%] -rotate-45 rounded-full bg-card/75 blur-[10cqw]" />
      <div className="absolute -bottom-[40%] -left-[30%] h-[90%] w-[115%] -rotate-45 rounded-full bg-[color-mix(in_srgb,var(--ring)_35%,var(--primary-foreground))] blur-[10cqw]" />
      <svg aria-hidden="true" className="absolute size-full opacity-[.12] mix-blend-soft-light">
        <filter id={grainId}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".8"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${grainId})`} />
      </svg>
    </div>
  );
}

const SCENE_DURATION: Partial<Record<WalletScene, number>> = {
  send: 20,
  pockets: 10.133333,
  review: 4.033333,
  unlock: 4.666667,
  bridge: 5,
};

function PocketPortrait({ time, index }: { time: MotionValue<number>; index: number }) {
  const positions = [
    [38.5, 32, 28],
    [21, 12, 22],
    [43, 6, 15],
    [65, 31, 12],
    [21.5, 42, 15],
    [56, 64, 22],
    [34, 69, 15],
    [58, 24, 7],
    [35, 64, 7],
  ];
  const [left, top, width] = positions[index];
  const start = 5.9 + index * 0.11;
  const scale = useTransform(
    time,
    [0, start, start + 0.7, start + 0.95, 10.133333],
    [0, 0, 1.04, 1, 1],
  );
  const opacity = useTransform(time, [0, start, start + 0.15, 10.133333], [0, 0, 1, 1]);
  return (
    <motion.div
      data-pocket-portrait
      style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, scale, opacity }}
      className="absolute aspect-square overflow-hidden rounded-full"
    >
      {index === 6 ? (
        <span className="faircoin-editorial-green flex size-full items-center justify-center bg-ring text-[6cqw] text-primary-foreground">
          FAIR
        </span>
      ) : (
        <Avatar person={index % 6} className="size-full" />
      )}
    </motion.div>
  );
}

/** Source track: four designs, 31.25cqw apart, one upward pass and full flip per five seconds.
 * A second copy covers the cropped top/bottom while a card wraps; both faces stay continuous.
 */
function BridgeCard({ time, index }: { time: MotionValue<number>; index: number }) {
  const { t } = useTranslation();
  const design = index % 4;
  const network = t(design % 2 ? 'faircoinDemo.wrappedNetwork' : 'faircoinDemo.mainnet');
  const position = useTransform(time, (t) => {
    const wrapped = ((((design * 31.25 - t * 25 + 62.5) % 125) + 125) % 125) - 62.5;
    return index < 4 ? wrapped : wrapped + (wrapped >= 0 ? -125 : 125);
  });
  const y = useTransform(position, (value) => `${value}cqw`);
  const rotateX = useTransform(position, (value) => (-value * 360) / 125);
  const theme =
    design === 1
      ? 'faircoin-editorial-dark bg-primary-foreground text-foreground'
      : design === 2
        ? 'faircoin-editorial-green bg-ring text-primary-foreground'
        : 'faircoin-editorial bg-card text-foreground';
  return (
    <motion.div
      data-bridge-card
      data-bridge-design={design}
      style={{ y, rotateX }}
      className="absolute left-[19%] top-1/2 aspect-[1.6] w-[62%] -translate-y-1/2 [transform-style:preserve-3d]"
    >
      <div
        data-bridge-front
        className={`${theme} absolute inset-0 overflow-hidden rounded-[2.3cqw] px-[7%] py-[5%] [backface-visibility:hidden]`}
      >
        <div
          className={`absolute inset-0 opacity-30 ${design % 2 ? 'bg-[repeating-linear-gradient(25deg,transparent_0_9%,currentColor_10%_10.5%,transparent_11%_18%)]' : 'bg-[repeating-radial-gradient(ellipse_at_70%_40%,transparent_0_7%,currentColor_7.5%_8%,transparent_8.5%_14%)]'}`}
        />
        <div className="relative flex items-center justify-between">
          <span className="text-[4.5cqw] font-semibold">{design % 2 ? 'WFAIR' : 'FAIR'}</span>
          <CoinMark className="size-[6cqw]" />
        </div>
        <p className="relative mt-[24%] text-[3cqw]">{network}</p>
      </div>
      <div
        data-bridge-back
        className="faircoin-editorial absolute inset-0 overflow-hidden rounded-[2.3cqw] bg-muted text-foreground [backface-visibility:hidden] [transform:rotateY(180deg)]"
      >
        <div className="mt-[8%] h-[20%] bg-primary/85" />
        <div className="px-[7%] pt-[8%] text-right text-[2.8cqw]">
          <p>{network}</p>
          <p className="mt-[5%] text-[2.3cqw] text-muted-foreground">
            {t('faircoinDemo.yourKeys')}
          </p>
        </div>
        <CoinMark className="absolute bottom-[9%] left-[7%] size-[6cqw]" />
      </div>
    </motion.div>
  );
}

function PaymentNotice({ time, index }: { time: MotionValue<number>; index: number }) {
  const { t } = useTranslation();
  // Four arrivals per source clip: hold, advance the stack, then hold again.
  // The outgoing card fades below the stack; it never makes the foreground translucent.
  const frame = useTransform(time, (t) => {
    const phase = ((((t / 4.033333) * 4 + 4 - index) % 4) + 4) % 4;
    const slot = Math.floor(phase);
    const local = phase - slot;
    const p = Math.max(0, Math.min(1, (local - 0.2) / 0.55));
    const progress = p * p * (3 - 2 * p);
    const incoming = Math.max(0, Math.min(1, (local - 0.25) / 0.5));
    const incomingProgress = 1 - (1 - incoming) ** 2;
    const positions = [0, 44, -13.5, -7.5, 0];
    const scales = [1, 1, 0.68, 0.82, 1];
    const tween = slot === 3 ? incomingProgress : progress;
    let opacity =
      slot === 0
        ? local < 0.35
          ? 1
          : 1 - progress
        : slot === 1
          ? 0.3 * Math.max(0, (local - 0.65) / 0.35)
          : slot === 2
            ? 0.3 + 0.4 * progress
            : local <= 0.25
              ? 0.7
              : 1;
    opacity = Math.max(0, Math.min(1, opacity));
    return {
      y: slot === 1 ? -13.5 : positions[slot] + (positions[slot + 1] - positions[slot]) * tween,
      scale: scales[slot] + (scales[slot + 1] - scales[slot]) * tween,
      opacity,
      layer: slot === 0 ? 3 : slot === 3 ? (local > 0.25 ? 4 : 2) : slot === 2 ? 1 : 0,
    };
  });
  const y = useTransform(frame, (f) => `${f.y}cqw`);
  const scale = useTransform(frame, (f) => f.scale);
  const opacity = useTransform(frame, (f) => f.opacity);
  const zIndex = useTransform(frame, (f) => f.layer);
  return (
    <motion.div
      data-payment-notice
      style={{ y, scale, opacity, zIndex }}
      className="faircoin-editorial absolute inset-x-[8%] top-[43.5%] flex items-center gap-[4%] rounded-[4cqw] bg-card px-[4.2%] py-[5%] text-foreground"
    >
      <span className="faircoin-editorial-green flex size-[10cqw] shrink-0 items-center justify-center rounded-full bg-ring text-[6cqw] text-primary-foreground">
        !
      </span>
      <span className="text-[4.7cqw] font-semibold leading-tight">
        {t('faircoinDemo.reviewNotice')}
        <span className="mt-[1%] block text-[4.2cqw] font-normal text-muted-foreground">
          {t('faircoinDemo.sendAmount', { amount: ['12.50', '65.00', '31.21', '20.00'][index] })}
        </span>
      </span>
    </motion.div>
  );
}

/** Original FairCoin artwork with the source page's framing and timed sequences.
 * Decorative balances, addresses and people are examples, never connected wallets.
 */
export default function WalletScenes({
  scene,
  square = false,
}: {
  scene: WalletScene;
  square?: boolean;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { amount: 0.25 });
  const reduce = usePrefersReducedMotion();
  const [paused, setPaused] = useState(false);
  const time = useMotionValue(0);
  const controls = useRef<ReturnType<typeof animate> | null>(null);
  const duration = SCENE_DURATION[scene] ?? 1;
  const animated = scene in SCENE_DURATION;
  useEffect(() => {
    const clock = animate(time, [0, duration], { duration, repeat: Infinity, ease: 'linear' });
    clock.pause();
    controls.current = clock;
    return () => clock.stop();
  }, [time, duration]);
  useEffect(() => {
    if (visible && !paused && !reduce && animated) controls.current?.play();
    else controls.current?.pause();
    if (reduce) {
      if (controls.current) controls.current.time = 0;
      time.set(0);
    }
  }, [visible, paused, reduce, animated, time]);
  const sendAmount = useTransform(time, (t): string =>
    t < 1.2 || t >= 19 ? '0' : t < 1.7 ? '6' : '65',
  );
  const sheetY = useTransform(
    time,
    [0, 2.6, 3.2, 18.1, 18.8, 20],
    ['105%', '105%', '0%', '0%', '105%', '105%'],
  );
  const confirmation = useTransform(time, [0, 5, 5.5, 19, 19.2, 20], [0, 0, 1, 1, 0, 0]);
  const sent = useTransform(time, [0, 10, 10.5, 19, 19.2, 20], [0, 0, 1, 1, 0, 0]);
  const amount = useTransform(time, (t) =>
    t < 1 ? 125 : t < 1.8 ? 220 : t < 2.6 ? 390 : t < 3.4 ? 410 : 500,
  );
  const amountText = useTransform(amount, (n) => `⊜${n}`);
  const contribution = useTransform(time, (t): string =>
    t < 1 ? '+125' : t < 1.8 ? '+95' : t < 2.6 ? '+170' : t < 3.4 ? '+20' : '+90',
  );
  const ringLength = useTransform(
    time,
    [0, 0.5, 1, 1.5, 1.8, 2.3, 2.6, 3.1, 3.4, 3.9, 10.133333],
    [0.05, 0.25, 0.25, 0.44, 0.44, 0.78, 0.78, 0.82, 0.82, 1, 1],
  );
  const ringScale = useTransform(time, [0, 5.5, 6.3, 10.133333], [1, 1, 0.75, 0.75]);
  const ringOpacity = useTransform(time, [0, 5.5, 6.3, 10.133333], [1, 1, 0, 0]);
  const contributionOpacity = useTransform(time, [0, 4.4, 4.8, 10.133333], [1, 1, 0, 0]);
  const communityOpacity = useTransform(
    time,
    [0, 5.5, 6.5, 9.83, 10, 10.1, 10.133333],
    [0, 0, 1, 1, 0.68, 0, 0],
  );
  const clusterScale = useTransform(
    time,
    [0, 9.75, 9.8, 10, 10.1, 10.133333],
    [1, 1, 0.95, 0.12, 0, 0],
  );
  const clusterOpacity = useTransform(time, [0, 10, 10.1, 10.133333], [1, 1, 0, 0]);
  const toggled = useTransform(
    time,
    [0, 1.2, 1.6, 3.5, 3.9, 4.666667],
    ['0%', '0%', '77%', '77%', '0%', '0%'],
  );
  const theme = ['activity', 'unlock', 'balance', 'bridge'].includes(scene)
    ? 'faircoin-editorial-dark bg-primary-foreground text-foreground'
    : scene === 'review'
      ? 'faircoin-editorial-green bg-ring text-primary-foreground'
      : 'faircoin-editorial bg-background text-foreground';
  return (
    <div
      ref={ref}
      data-wallet-scene={scene}
      data-paused={paused || reduce || !visible}
      className={`relative isolate w-full overflow-hidden rounded-[12px] lg:rounded-[20px] [container-type:inline-size] ${square ? 'aspect-square' : 'aspect-square lg:aspect-[1.3187]'} ${theme}`}
    >
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
        {(scene === 'receive' || scene === 'lock') && <SoftBackdrop />}
        {scene === 'send' && (
          <div className="faircoin-editorial-green absolute left-1/2 top-[5.5%] aspect-[.462] w-[41%] -translate-x-1/2 overflow-hidden rounded-[14%/6.5%] bg-ring text-primary-foreground [container-type:inline-size] lg:w-[31.4%]">
            <StatusBar />
            <div className="mt-[9%] flex items-center justify-between px-[8%] text-[7cqw]">
              <span className="flex size-[7cqw]">
                <RiQrCodeLine fill="currentColor" style={FILL_BOX} />
              </span>
              <span className="ml-auto mr-[8%] flex size-[7cqw]">
                <RiSearchLine fill="currentColor" style={FILL_BOX} />
              </span>
              <Avatar person={0} className="size-[11cqw]" />
            </div>
            <p className="mt-[13%] text-center text-[28cqw] leading-none tracking-[-.06em]">
              ⊜<motion.span>{sendAmount}</motion.span>
            </p>
            <div className="mt-[16%] grid grid-cols-3 gap-y-[8cqw] px-[4%] text-center text-[7cqw]">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '·', '0', '‹'].map((n) => (
                <span key={n}>{n}</span>
              ))}
            </div>
            <div className="mt-[15%] flex gap-[2%] px-[4%] text-center text-[4.3cqw]">
              <span className="flex-1 rounded-full bg-primary-foreground/10 py-[5%]">
                {t('faircoinDemo.receive')}
              </span>
              <span className="flex-1 rounded-full bg-primary-foreground/10 py-[5%]">
                {t('faircoinDemo.send')}
              </span>
            </div>
            <div className="mt-[7%] flex justify-around text-[6cqw]">
              <span>⌂</span>
              <CoinMark className="size-[7cqw]" />
              <span>◷</span>
            </div>
            <motion.div
              style={{ y: sheetY }}
              className="faircoin-editorial absolute inset-x-0 bottom-0 h-[65%] rounded-t-[10cqw] bg-card p-[4%] text-foreground"
            >
              <div className="mx-auto h-[1.5cqw] w-[9cqw] rounded-full bg-muted-foreground/50" />
              <span className="mt-[6%] block text-[8cqw]">×</span>
              <p className="mt-[6%] text-[8cqw] font-semibold">
                {t('faircoinDemo.sendAmount', { amount: 65 })}{' '}
                <span className="text-muted-foreground">{t('faircoinDemo.sendAmountTo')}</span>
              </p>
              <div className="mt-[5%] rounded-full bg-background px-[5%] py-[5%] text-[4cqw] text-muted-foreground">
                ⌕ {t('faircoinDemo.nameOrAddress')}
              </div>
              {FRIENDS.slice(0, 3).map(([name], i) => (
                <div key={name} className="mt-[8%] flex items-center gap-[5%]">
                  <Avatar person={i} className="size-[13cqw]" />
                  <span className="text-[4.8cqw] font-medium">
                    {name}
                    <span className="block text-[3.5cqw] font-normal text-muted-foreground">
                      {t('faircoinDemo.savedContact')}
                    </span>
                  </span>
                </div>
              ))}
              <motion.div
                style={{ opacity: confirmation }}
                className="absolute inset-0 flex flex-col items-center rounded-t-[10cqw] bg-card px-[7%] pt-[13%]"
              >
                <Avatar person={0} className="size-[26cqw]" />
                <p className="mt-[8%] text-[6cqw]">{t('faircoinDemo.toPerson')}</p>
                <p className="mt-[5%] text-[19cqw] tracking-tight">⊜65.00</p>
                <p className="mt-[4%] text-[4cqw] text-muted-foreground">
                  {t('faircoinDemo.mainnet')}
                </p>
                <div className="mt-[10%] flex w-full justify-between text-[4cqw]">
                  <span>{t('faircoinDemo.networkFee')}</span>
                  <span>{t('faircoinDemo.feeNormal')}</span>
                </div>
                <span className="mt-auto mb-[8%] w-full rounded-full bg-primary py-[6%] text-center text-[5cqw] text-primary-foreground">
                  {t('faircoinDemo.reviewPayment')}
                </span>
              </motion.div>
              <motion.div
                data-send-complete
                style={{ opacity: sent }}
                className="absolute inset-0 flex flex-col items-center justify-center rounded-t-[10cqw] bg-card text-foreground"
              >
                <span className="faircoin-editorial-green flex size-[25cqw] items-center justify-center rounded-full bg-ring text-[16cqw] text-primary-foreground">
                  <RiCheckLine fill="currentColor" />
                </span>
                <p className="mt-[9%] text-[8cqw] font-semibold">{t('faircoinDemo.paymentSent')}</p>
                <p className="mt-[5%] text-[5cqw] text-muted-foreground">
                  {t('faircoinDemo.sentTo')}
                </p>
              </motion.div>
            </motion.div>
          </div>
        )}
        {scene === 'activity' && (
          <div className="absolute left-1/2 top-[10.2%] w-[77%] -translate-x-1/2 space-y-[1cqw] lg:w-[58.6%]">
            {FRIENDS.map(([name, note, value, day], i) => (
              <div
                key={name}
                className="faircoin-editorial flex h-[20cqw] items-start gap-[3cqw] rounded-[3cqw] bg-card px-[2cqw] py-[1.8cqw] text-foreground lg:h-[15cqw]"
              >
                <Avatar person={i} className="mt-[.2cqw] size-[12cqw] lg:size-[8.8cqw]" />
                <div className="min-w-0 flex-1 text-[3.9cqw] leading-[1.35] lg:text-[3cqw]">
                  <p className="whitespace-nowrap font-semibold">{name}</p>
                  <p className="mt-[.4cqw] whitespace-nowrap text-[3.2cqw] text-muted-foreground lg:text-[2.5cqw]">
                    {t(`faircoinDemo.${note}`)}
                  </p>
                  <p className="text-[3.2cqw] text-muted-foreground lg:text-[2.5cqw]">
                    {t(`faircoinDemo.${day}`)}
                  </p>
                </div>
                <span className="pt-[.2cqw] text-right text-[3.5cqw] font-semibold leading-tight lg:text-[2.9cqw]">
                  {value}
                  <span className="block text-[2.5cqw] font-normal text-muted-foreground lg:text-[1.7cqw]">
                    FAIR
                  </span>
                </span>
              </div>
            ))}
          </div>
        )}
        {scene === 'receive' && (
          <div className="faircoin-editorial absolute left-1/2 top-[8.8%] aspect-[.462] w-[43%] -translate-x-1/2 overflow-hidden rounded-[12%/5.5%] bg-card text-foreground [container-type:inline-size] lg:w-[29%]">
            <StatusBar />
            <div className="mt-[7%] flex justify-between px-[6%] text-[8cqw]">
              <span>←</span>
              <span>?</span>
            </div>
            <div className="px-[7%]">
              <p className="mt-[14%] text-[8cqw] font-semibold leading-tight">
                {t('faircoinDemo.receiveTitle')}
              </p>
              <p className="mt-[5%] text-[4.5cqw] text-muted-foreground">
                {t('faircoinDemo.receiveSubtitle')}
              </p>
              <QRCodeSVG
                value="FAIRWallet illustrative preview — not a payment address"
                bgColor="var(--card)"
                fgColor="var(--foreground)"
                className="mx-auto my-[18%] h-auto w-[88%]"
              />
              <p className="text-center text-[4.5cqw] text-muted-foreground">
                {t('faircoinDemo.preview')}
              </p>
              <div className="mt-[16%] rounded-full bg-primary py-[7%] text-center text-[5cqw] text-primary-foreground">
                {t('faircoinDemo.copyAddress')}
              </div>
              <p className="mt-[7%] text-center text-[4.8cqw]">{t('faircoinDemo.sharePayment')}</p>
            </div>
            <div className="absolute bottom-[1.5%] left-[34%] h-[1cqw] w-[32%] rounded-full bg-primary" />
          </div>
        )}
        {scene === 'pockets' && (
          <>
            <motion.div
              data-pocket-balance
              style={{ scale: ringScale, opacity: ringOpacity }}
              className="absolute inset-x-[12%] top-1/2 aspect-square -translate-y-1/2 lg:inset-x-[21%]"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 400 400"
                className="absolute size-full overflow-visible -rotate-90"
              >
                <circle
                  cx="200"
                  cy="200"
                  r="193"
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth="3"
                />
                <motion.circle
                  cx="200"
                  cy="200"
                  r="193"
                  fill="none"
                  stroke="var(--ring)"
                  strokeWidth="15"
                  strokeLinecap="round"
                  style={{ pathLength: ringLength }}
                  className="faircoin-editorial-green"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <motion.span
                  style={{ opacity: contributionOpacity }}
                  className="mb-[4%] rounded-full bg-muted/50 px-[5%] py-[2%] text-[4cqw] lg:text-[3cqw]"
                >
                  {contribution}
                </motion.span>
                <motion.span className="text-[16cqw] font-semibold leading-none tracking-[-.065em] lg:text-[12.3cqw]">
                  {amountText}
                </motion.span>
                <span className="mt-[4%] text-[4.8cqw] text-muted-foreground lg:text-[3.5cqw]">
                  {t('faircoinDemo.inPocket')}
                </span>
              </div>
            </motion.div>
            <motion.div
              data-pocket-completion
              style={{ opacity: communityOpacity }}
              className="faircoin-editorial-dark absolute inset-0 bg-primary-foreground"
            />
            <motion.div
              data-pocket-portraits
              style={{ scale: clusterScale, opacity: clusterOpacity }}
              className="absolute inset-0 origin-[50%_52%]"
            >
              {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((index) => (
                <PocketPortrait key={index} time={time} index={index} />
              ))}
            </motion.div>
          </>
        )}
        {scene === 'lock' && (
          <div className="absolute left-1/2 top-1/2 h-[32%] w-[24%] -translate-x-1/2 -translate-y-1/2 lg:w-[18%]">
            <div className="absolute inset-x-[20%] top-0 h-[60%] rounded-t-full border-[2cqw] border-primary" />
            <div className="absolute inset-x-0 bottom-0 flex h-[68%] items-center justify-center rounded-[4cqw] bg-primary">
              <CoinMark className="faircoin-editorial-green h-[66%] w-[50%] text-ring" />
            </div>
          </div>
        )}
        {scene === 'review' &&
          [0, 1, 2, 3].map((index) => <PaymentNotice key={index} time={time} index={index} />)}
        {scene === 'recovery' && (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 400 400"
              className="absolute size-full bg-muted text-card"
              preserveAspectRatio="xMidYMid slice"
            >
              <g fill="none" stroke="currentColor" strokeWidth="2">
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
                  <path
                    key={`street-${i * 54}`}
                    d={`M${i * 54 - 100} -20 L${i * 54 + 100} 420 M-20 ${i * 55 - 130} L420 ${i * 55 + 130}`}
                  />
                ))}
                <path
                  d="M-20 305C100 270 120 160 210 180S320 100 430 60 M100 -20C150 80 80 190 140 250S240 340 220 420"
                  strokeWidth="14"
                />
                <path
                  d="M-20 305C100 270 120 160 210 180S320 100 430 60 M100 -20C150 80 80 190 140 250S240 340 220 420"
                  stroke="var(--border)"
                  strokeWidth="7"
                />
              </g>
            </svg>
            <div className="faircoin-editorial absolute inset-x-[16%] top-[20%] rounded-[4cqw] bg-card p-[4%] text-foreground">
              <span className="faircoin-editorial-green flex size-[8cqw] items-center justify-center rounded-full bg-ring text-[5cqw] text-primary-foreground">
                <RiKey2Line fill="currentColor" />
              </span>
              <p className="mt-[4%] text-[5.5cqw] font-semibold leading-tight">
                {t('faircoinDemo.keysStay')}
                <br />
                {t('faircoinDemo.keysStayLine2')}
              </p>
              <div className="mt-[13%] space-y-[3cqw] text-[2.9cqw]">
                <p>◉ {t('faircoinDemo.selfCustody')}</p>
                <p>⌁ {t('faircoinDemo.backupPhrase')}</p>
                <p>⌘ {t('faircoinDemo.backupOffline')}</p>
                <p>⌕ {t('faircoinDemo.neverShare')}</p>
              </div>
            </div>
          </>
        )}
        {scene === 'unlock' && (
          <div className="absolute inset-x-0 top-[39.5%] flex flex-col items-center">
            <div className="faircoin-editorial-green w-[35%] rounded-full bg-ring p-[1.5%]">
              <motion.div
                style={{ x: toggled }}
                className="faircoin-editorial flex aspect-square w-[56%] items-center justify-center rounded-full bg-card text-[7cqw] text-foreground"
              >
                <RiLockLine fill="currentColor" />
              </motion.div>
            </div>
            <span className="mt-[4%] text-[6.7cqw]">{t('faircoinDemo.walletLock')}</span>
          </div>
        )}
        {scene === 'balance' && (
          <div className="absolute inset-x-[13.5%] top-[17%]">
            <div className="faircoin-editorial-green absolute -top-[13%] inset-x-0 h-[45%] overflow-hidden rounded-[4cqw] bg-ring text-primary-foreground">
              <div className="absolute inset-0 opacity-40 bg-[repeating-radial-gradient(ellipse_at_10%_10%,transparent_0_8%,var(--primary-foreground)_9%_10%,transparent_11%_15%)]" />
              <p className="relative px-[8%] pt-[8%] text-[3cqw]">
                {t('faircoinDemo.myWalletTitle')}
              </p>
            </div>
            <div className="faircoin-editorial relative mt-[15%] rounded-[4cqw] bg-card px-[5%] pb-[5%] pt-[11%] text-foreground">
              <p className="text-center text-[3.4cqw] font-semibold">
                {t('faircoinDemo.balanceTitle')}
              </p>
              <p className="text-center text-[10.5cqw] font-semibold tracking-[-.05em]">⊜512.70</p>
              <div className="mt-[10%] flex gap-[3%] text-center text-[3cqw]">
                {(['send', 'receive'] as const).map((action) => (
                  <span
                    key={action}
                    className="flex-1 rounded-full bg-primary py-[4%] text-primary-foreground"
                  >
                    {t(`faircoinDemo.${action}`)}
                  </span>
                ))}
              </div>
              <div className="mt-[11%] flex items-center justify-between text-[3cqw]">
                <span className="flex items-center gap-[1cqw]">
                  <span className="faircoin-editorial-green flex text-ring">
                    <RiCheckLine fill="currentColor" />
                  </span>{' '}
                  {t('faircoinDemo.myWallet')}
                </span>
                <span className="text-muted-foreground">FairCoin ›</span>
              </div>
            </div>
          </div>
        )}
        {scene === 'bridge' && (
          <div className="absolute inset-0 [perspective:180cqw] [transform-style:preserve-3d]">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((index) => (
              <BridgeCard key={index} time={time} index={index} />
            ))}
          </div>
        )}
      </div>
      {animated && !reduce && (
        <Button asChild appearance="outline" tone="neutral" iconOnly size="sm">
          <button
            type="button"
            aria-label={t(paused ? 'faircoinDemo.playScene' : 'faircoinDemo.pauseScene')}
            aria-pressed={paused}
            onClick={() => setPaused(!paused)}
            className="absolute bottom-[2.5%] left-[2%] z-10"
          >
            {paused ? (
              <span className="flex size-3">
                <RiPlayFill fill="currentColor" style={FILL_BOX} />
              </span>
            ) : (
              <span className="flex size-3">
                <RiPauseFill fill="currentColor" style={FILL_BOX} />
              </span>
            )}
          </button>
        </Button>
      )}
    </div>
  );
}
