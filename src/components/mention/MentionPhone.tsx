import { useLayoutEffect, useRef } from 'react';
import { motion, useMotionValue, useTransform, type MotionValue } from 'framer-motion';
import { useTheme } from '@oxy.so/bloom/theme';
import { RiSearchLine } from '@oxy.so/bloom/icons/RiSearchLine';
import { RiQuillPenLine } from '@oxy.so/bloom/icons/RiQuillPenLine';
import { RiWifiLine } from '@oxy.so/bloom/icons/RiWifiLine';
import { MenuIcon } from '@oxy.so/bloom/icons/MenuIcon';
import { recipeStyle } from '../brand/recipe-style';
import phoneFrame from '../../assets/mention/phone.png';
import { MENTION_POSTS, profiles } from './data';
import MentionPostCard from './MentionPostCard';
import { Clips, WatchVideo } from './MentionFilms';
import SocialStory from './SocialStory';
import type { useMentionEntrance } from './useMentionEntrance';

function PhoneStatus() {
  return (
    <div className="mention-status">
      <span>9:41</span>
      <div>
        <i />
        <i />
        <i />
        <i />
        <RiWifiLine fill="currentColor" />
        <b />
      </div>
    </div>
  );
}

function HomeBar({ offset, animate }: { offset: MotionValue<number>; animate: boolean }) {
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element) return;
    element.dataset.collapsed = 'false';
    if (!animate) return;

    // Accumulate small trackpad events before changing direction. The bar
    // follows the Motion value directly, including when the phone resizes.
    let previous = 0;
    const update = (next: number) => {
      const delta = next - previous;
      if (Math.abs(delta) < 6 && next < 0) return;
      previous = next;
      const collapsed = String(next < 0 && delta < 0);
      if (element.dataset.collapsed !== collapsed) element.dataset.collapsed = collapsed;
    };
    update(offset.get());
    return offset.on('change', update);
  }, [animate, offset]);

  return (
    <div className="mention-tabbar" ref={bar}>
      <div className="mention-glass mention-dock">
        <span>
          <i className="mention-home" />
          <small>Home</small>
        </span>
        <span>
          <i className="mention-clips" />
          <small>Clips</small>
        </span>
        <span>
          <i className="mention-like" />
          <small>Activity</small>
        </span>
        <span>
          <img src={profiles.nate.avatar} alt="" />
          <small>Profile</small>
        </span>
      </div>
      <span className="mention-glass mention-write">
        <RiQuillPenLine fill="currentColor" />
      </span>
    </div>
  );
}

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
  const screen = useRef<HTMLDivElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const distance = useMotionValue(0);
  const scroll = useTransform(progress, [0.405, 0.9], [0, 1]);
  const cover = useTransform(progress, [1, 1.035, 1.105], [0, 0.74, 1]);
  const bezel = useTransform(progress, [3.58, 3.64], [1, 0]);
  const y = useTransform(() => -distance.get() * scroll.get());
  // Track the actual post offset, including on single-frame scroll jumps.
  const tabs = useTransform(
    y,
    (offset) => `translateY(max(calc(-1 * var(--story-height)), ${offset}px))`,
  );
  const manualTabs = useTransform(progress, (p) =>
    p ? 'translateY(calc(-1 * var(--story-height)))' : 'none',
  );

  // Measure layout heights before the phone's entry rotation. ResizeObserver
  // also catches portrait changes, late font swaps and image decoding.
  useLayoutEffect(() => {
    const viewport = screen.current;
    const list = feed.current;
    if (!animate || !viewport || !list) return;
    const measure = () => {
      distance.set(Math.max(0, list.offsetHeight - viewport.clientHeight));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(list);
    measure();
    return () => observer.disconnect();
  }, [animate, distance]);

  return (
    <motion.div
      data-mention-phone
      dir="ltr"
      lang="en"
      data-sample-content
      className="mention-device"
      role="img"
      tabIndex={-1}
      aria-label="Mention on mobile. Sample posts, a video in Watch, a question for Alia, translation, coauthors, a Fediverse thread and Clips."
      style={{ transform: animate ? device : 'none' }}
    >
      <div
        className="mention-display"
        aria-hidden="true"
        style={recipeStyle('ember', isDark ? 'dark' : 'light')}
      >
        <PhoneStatus />
        <div className="mention-toolbar">
          <span className="mention-glass">
            <MenuIcon fill="currentColor" />
          </span>
          <span className="mention-glass">
            <RiSearchLine fill="currentColor" />
          </span>
          <motion.i
            ref={toolbarMark}
            className="mention-symbol"
            style={{ opacity: animate ? docked : 1 }}
          />
          <span className="mention-glass">Ask Alia</span>
        </div>
        <div className="mention-viewport" ref={screen}>
          <motion.div ref={feed} data-mention-posts style={animate ? { y } : undefined}>
            <div className="mention-prompt">
              <img src={profiles.nate.avatar} alt="" />
              What's new?
              <i className="mention-attach" />
            </div>
            {MENTION_POSTS.map((post) => (
              <MentionPostCard key={post.time} post={post} />
            ))}
          </motion.div>
          <motion.div
            className="mention-feed-head"
            style={{ transform: animate ? tabs : manualTabs }}
          >
            <div className="mention-stories">
              <span>
                <img src={profiles.nate.avatar} alt="" />
                Your story
              </span>
            </div>
            <div className="mention-tabs">
              <span>For You</span>
              <span>Following</span>
              <span>Trending</span>
              <span>Discover</span>
              <span>Mutuals</span>
            </div>
          </motion.div>
        </div>
        <HomeBar offset={y} animate={animate} />
        <motion.div className="mention-watch-backdrop" style={{ opacity: cover }} />
        <WatchVideo progress={progress} animate={animate} feed={feed} />
        <SocialStory progress={progress} />
      </div>
      <Clips progress={progress} animate={animate}>
        <PhoneStatus />
      </Clips>
      <motion.img
        className="mention-bezel"
        style={{ opacity: bezel }}
        src={phoneFrame}
        alt=""
        draggable={false}
      />
    </motion.div>
  );
}
