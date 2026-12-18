import { useTheme } from '@oxy.so/bloom/theme';
import { useLayoutEffect } from 'react';
import { easeInOut, motion, type MotionValue, useMotionValue, useTransform } from 'framer-motion';
import { recipeStyle } from '../brand/recipe-style';
import { WalletSendSheet } from '../faircoin/cash/FairWalletDemoScreens';
import WalletCanvas from '../faircoin/cash/WalletCanvas';
import MentionFeed from '../mention/MentionFeed';
import { MENTION_POSTS } from '../mention/data';
import { useMentionFeed } from '../mention/useMentionFeed';
import HomiioScreen from './HomiioScreen';
import InboshScreen from './InboshScreen';
import { chapters } from './homeAppTour';
import { featuredApps } from './homeProducts';

const posts = MENTION_POSTS.slice(0, 4);
const inbox = recipeStyle('oxy', 'dark');
const mention = { dark: recipeStyle('blue', 'dark'), light: recipeStyle('blue', 'light') };

type PreviewProps = { progress: MotionValue<number> };

function MentionScreen({ progress }: PreviewProps) {
  const { screen, feed, y, tabs } = useMentionFeed(progress);
  return <MentionFeed fixedDock posts={posts} screen={screen} feed={feed} offset={y} tabs={tabs} />;
}

function WalletScreen({ progress }: PreviewProps) {
  const open = useTransform(progress, [0.08, 0.78], [0, 1], { ease: easeInOut });
  const y = useTransform(open, [0, 1], ['105%', '0%']);
  const opacity = useTransform(open, [0, 0.5], [0, 1]);
  return (
    <WalletCanvas>
      <motion.div className="absolute inset-0 bg-background/55" style={{ opacity }}>
        <motion.div
          className="absolute inset-x-0 bottom-0 rounded-t-[28px] bg-card pb-4 shadow-xl"
          style={{ y }}
        >
          <WalletSendSheet />
        </motion.div>
      </motion.div>
    </WalletCanvas>
  );
}

const screens = {
  mention: { className: 'mention-display', Preview: MentionScreen },
  homiio: { className: 'homiio-theme', Preview: HomiioScreen },
  inbox: { className: 'home-app-mail', Preview: InboshScreen },
  faircoin: {
    className: 'fairwallet-app-demo bg-background text-foreground',
    Preview: WalletScreen,
  },
};

type ScreensProps = { active: number; timeline: MotionValue<number> };

function AppView({ index, active, timeline }: ScreensProps & { index: number }) {
  const { isDark } = useTheme();
  const { id } = featuredApps[index];
  const { start, end, from, to } = chapters[index];
  const local = useMotionValue(timeline.get());
  const progress = useTransform(local, [from, to], [0, 1]);
  // A tap can skip several apps. Keep the outgoing screen exactly as it
  // was, including its feed offset, until the new screen has covered it.
  useLayoutEffect(() => {
    if (index !== active) return;
    local.set(timeline.get());
    return timeline.on('change', (p) => {
      if (p >= start && p <= end) local.set(p);
    });
  }, [index, active, timeline, local, start, end]);
  const { className, Preview } = screens[id];
  const style =
    id === 'mention' ? mention[isDark ? 'dark' : 'light'] : id === 'inbox' ? inbox : undefined;

  return (
    <div
      className={`home-app-view ${className}`}
      data-screen={id}
      data-place={index < active ? 'before' : index > active ? 'after' : 'active'}
      style={style}
      lang={id === 'faircoin' ? undefined : 'en'}
    >
      <Preview progress={progress} />
    </div>
  );
}

/** Keep all four screens mounted so a reverse scroll can resume each demo. */
export default function AppScreens(props: ScreensProps) {
  return featuredApps.map(({ id }, index) => <AppView key={id} index={index} {...props} />);
}
