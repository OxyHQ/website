import { motion, useTransform, type MotionValue } from 'framer-motion';
import { useTheme } from '@oxy.so/bloom/theme';
import { recipeStyle } from '../brand/recipe-style';
import { PhoneFrame } from '../brand/PhoneFrame';
import MentionFeed from './MentionFeed';
import { useMentionFeed } from './useMentionFeed';
import { Clips, WatchVideo } from './MentionFilms';
import SocialStory from './SocialStory';
import type { useMentionEntrance } from './useMentionEntrance';

export default function MentionPhone({
  progress,
  animate,
  toolbarMark,
  device,
  docked,
}: {
  progress: MotionValue<number>;
  animate: boolean;
} & Pick<ReturnType<typeof useMentionEntrance>, 'toolbarMark' | 'device' | 'docked'>) {
  const { isDark } = useTheme();
  const scroll = useTransform(progress, [0.405, 0.9], [0, 1]);
  const cover = useTransform(progress, [1, 1.035, 1.105], [0, 0.74, 1]);
  const bezel = useTransform(progress, [3.58, 3.64], [1, 0]);
  const { screen, feed, y, tabs } = useMentionFeed(scroll, animate);
  const manualTabs = useTransform(progress, (p): string =>
    p ? 'translateY(calc(-1 * var(--story-height)))' : 'none',
  );

  return (
    <PhoneFrame
      data-mention-phone
      lang="en"
      data-sample-content
      className="mention-device"
      role="img"
      tabIndex={-1}
      aria-label="Mention on mobile. Sample posts, a video in Watch, a question for Gemies, translation, coauthors, a Fediverse thread and Clips."
      style={{ transform: animate ? device : 'none' }}
      screenClassName="mention-display"
      screenStyle={recipeStyle('blue', isDark ? 'dark' : 'light')}
      overlay={<Clips progress={progress} animate={animate} />}
      bezelOpacity={bezel}
    >
      <MentionFeed
        toolbarMark={toolbarMark}
        docked={animate ? docked : undefined}
        screen={screen}
        feed={feed}
        offset={animate ? y : undefined}
        tabs={animate ? tabs : manualTabs}
      />
      <motion.div className="mention-watch-backdrop" style={{ opacity: cover }} />
      <WatchVideo progress={progress} animate={animate} feed={feed} />
      <SocialStory progress={progress} />
    </PhoneFrame>
  );
}
