import { useLayoutEffect, useRef, type Ref } from 'react';
import { motion, type MotionValue } from 'framer-motion';
import { RiSearchLine } from '@oxy.so/bloom/icons/RiSearchLine';
import { RiQuillPenLine } from '@oxy.so/bloom/icons/RiQuillPenLine';
import { MenuIcon } from '@oxy.so/bloom/icons/MenuIcon';
import { MENTION_POSTS, profiles } from './data';
import MentionPostCard from './MentionPostCard';
import './MentionFeed.css';

function HomeBar({ offset }: { offset?: MotionValue<number> }) {
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element) return;
    element.dataset.collapsed = 'false';
    if (!offset) return;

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
  }, [offset]);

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

export default function MentionFeed({
  toolbarMark,
  docked,
  screen,
  feed,
  offset,
  tabs,
  fixedDock = false,
  posts = MENTION_POSTS,
}: {
  toolbarMark?: Ref<HTMLElement>;
  docked?: MotionValue<number>;
  screen?: Ref<HTMLDivElement>;
  feed?: Ref<HTMLDivElement>;
  offset?: MotionValue<number>;
  tabs?: MotionValue<string>;
  fixedDock?: boolean;
  posts?: typeof MENTION_POSTS;
}) {
  return (
    <>
      <div className="mention-toolbar">
        <span className="mention-glass">
          <MenuIcon fill="currentColor" />
        </span>
        <span className="mention-glass">
          <RiSearchLine fill="currentColor" />
        </span>
        <motion.i ref={toolbarMark} className="mention-symbol" style={{ opacity: docked ?? 1 }} />
        <span className="mention-glass">Ask Gemies</span>
      </div>
      <div className="mention-viewport" ref={screen}>
        <motion.div ref={feed} data-mention-posts style={offset ? { y: offset } : undefined}>
          <div className="mention-prompt">
            <img src={profiles.nate.avatar} alt="" />
            What's new?
            <i className="mention-attach" />
          </div>
          {posts.map((post) => (
            <MentionPostCard key={post.time} post={post} />
          ))}
        </motion.div>
        <motion.div className="mention-feed-head" style={{ transform: tabs }}>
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
      <HomeBar offset={fixedDock ? undefined : offset} />
    </>
  );
}
