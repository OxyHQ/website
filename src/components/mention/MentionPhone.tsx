import { useLayoutEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import { useTheme } from '@oxy.so/bloom/theme';
import { RiSearchLine } from '@oxy.so/bloom/icons/RiSearchLine';
import { RiQuillPenLine } from '@oxy.so/bloom/icons/RiQuillPenLine';
import { RiWifiLine } from '@oxy.so/bloom/icons/RiWifiLine';
import { MenuIcon } from '@oxy.so/bloom/icons/MenuIcon';
import { recipeStyle } from '../brand/recipe-style';
import phoneFrame from '../../assets/mention/phone.png';
import avatar from '../../assets/mention/avatar-nate.jpg';
import { MENTION_POSTS } from './data';
import MentionPostCard from './MentionPostCard';

function HomeBar({ offset, animate }: { offset: MotionValue<number>; animate: boolean }) {
  const [collapsed, collapse] = useState(false);
  const previous = useRef(0);
  // The bar follows the reading direction. Accumulate small trackpad events
  // before switching states, so a tiny reversal won't toggle the bar.
  useMotionValueEvent(offset, 'change', (next) => {
    const delta = next - previous.current;
    if (Math.abs(delta) < 6 && next < 0) return;
    previous.current = next;
    collapse(next < 0 && delta < 0);
  });
  return (
    <div className="mention-tabbar" data-collapsed={animate && collapsed}>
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
          <img src={avatar} alt="" />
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
}: {
  progress: MotionValue<number>;
  animate: boolean;
}) {
  const { isDark } = useTheme();
  const screen = useRef<HTMLDivElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const stories = useRef<HTMLDivElement>(null);
  const distance = useMotionValue(0);
  const storyHeight = useMotionValue(0);
  const rise = useTransform(progress, [0.105, 0.365], ['105svh', '0svh'], {
    ease: (v) => 1 - (1 - v) ** 3,
  });
  const tilt = useTransform(progress, [0.11, 0.36], [-9, 0]);
  const x = useTransform(progress, [0.11, 0.36], ['-20%', '0%']);
  const scroll = useTransform(progress, [0.405, 0.99], [0, 1]);
  const y = useTransform(() => -distance.get() * scroll.get());
  const tabsY = useTransform(() => Math.max(-storyHeight.get(), y.get()));

  // Measure layout heights before the phone's entry rotation. ResizeObserver
  // also catches portrait changes, late font swaps and image decoding.
  useLayoutEffect(() => {
    const viewport = screen.current;
    const list = feed.current;
    const story = stories.current;
    if (!viewport || !list || !story || !animate) return;
    const measure = () => {
      distance.set(Math.max(0, list.offsetHeight - viewport.clientHeight));
      storyHeight.set(story.offsetHeight);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(list);
    observer.observe(story);
    measure();
    return () => observer.disconnect();
  }, [animate, distance, storyHeight]);

  return (
    <motion.div
      data-mention-phone
      dir="ltr"
      lang="en"
      data-sample-content
      className="mention-device"
      role="img"
      aria-label="Example of Mention Home. Stories scroll away, the selected For You tab stays pinned and photo posts move through the feed."
      style={animate ? { x, y: rise, rotate: tilt } : undefined}
    >
      <div
        className="mention-display"
        aria-hidden="true"
        style={recipeStyle('ember', isDark ? 'dark' : 'light')}
      >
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
        <div className="mention-toolbar">
          <span className="mention-glass">
            <MenuIcon fill="currentColor" />
          </span>
          <span className="mention-glass">
            <RiSearchLine fill="currentColor" />
          </span>
          <i className="mention-symbol" />
          <span className="mention-glass">Ask Alia</span>
        </div>
        <div className="mention-viewport" ref={screen}>
          <motion.div ref={feed} data-mention-posts style={animate ? { y } : undefined}>
            <div className="mention-prompt">
              <img src={avatar} alt="" />
              What's new?
              <i className="mention-attach" />
            </div>
            {MENTION_POSTS.map((post) => (
              <MentionPostCard key={post.time} post={post} />
            ))}
          </motion.div>
          <motion.div className="mention-feed-head" style={animate ? { y: tabsY } : undefined}>
            <div className="mention-stories" ref={stories}>
              <span>
                <img src={avatar} alt="" />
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
      </div>
      <img className="absolute inset-0 size-full" src={phoneFrame} alt="" draggable={false} />
    </motion.div>
  );
}
