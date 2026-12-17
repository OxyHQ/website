import { useLayoutEffect, useRef } from 'react';
import { motion, useTransform, type MotionStyle, type MotionValue } from 'framer-motion';
import { RiArrowLeftLine } from '@oxy.so/bloom/icons/RiArrowLeftLine';
import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { RiCheckLine } from '@oxy.so/bloom/icons/RiCheckLine';
import { RiCloseLine } from '@oxy.so/bloom/icons/RiCloseLine';
import { RiDeleteBinLine } from '@oxy.so/bloom/icons/RiDeleteBinLine';
import { RiDraftLine } from '@oxy.so/bloom/icons/RiDraftLine';
import { RiEqualizerLine } from '@oxy.so/bloom/icons/RiEqualizerLine';
import { RiGlobalLine } from '@oxy.so/bloom/icons/RiGlobalLine';
import { RiMoreFill } from '@oxy.so/bloom/icons/RiMoreFill';
import { RiSearchLine } from '@oxy.so/bloom/icons/RiSearchLine';
import { RiUserAddLine } from '@oxy.so/bloom/icons/RiUserAddLine';
import { useTranslation } from '../../lib/i18n';
import lake from '../../assets/mention/lake.webp';
import { profiles } from './data';
import { smoothStep } from './tour';
import MentionPostCard from './MentionPostCard';
import './SocialStory.css';

type StoryProps = { progress: MotionValue<number> };

const { sol, kai, sora, mia } = profiles;
const dip = 'Two hours up. One very cold swim.';
const reply = 'We were out before the camera timer went off.';
const japanese = '湖が小さな空のかけらみたい。';

function usePhase(progress: MotionValue<number>, from: number, to: number) {
  return useTransform(progress, (p) => smoothStep(from, to, p));
}

function usePress(progress: MotionValue<number>, down: number, hold: number, up: number) {
  return useTransform(progress, (p) => smoothStep(down, hold, p) - smoothStep(hold, up, p));
}

function useWriting(progress: MotionValue<number>, start: number, end: number, text: string) {
  return useTransform(progress, (p) => {
    const t = Math.max(0, Math.min(1, (p - start) / (end - start)));
    return text.slice(0, Math.round(text.length * t));
  });
}

// The same landscape starts on the Watch player, changes crop between
// three post layouts, then fills the display before the first clip plays.
function TripPhoto({ progress }: StoryProps) {
  const photo = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    const image = photo.current;
    const screen = image?.parentElement;
    const slots = screen?.querySelectorAll<HTMLElement>('.mention-photo-slot');
    if (!image || !screen || !slots || slots.length !== 3) return;
    const measure = () => [
      { x: 0, y: 0, width: screen.clientWidth, height: (screen.clientWidth * 9) / 16 },
      ...Array.from(slots, (slot) => ({
        x: slot.offsetLeft,
        y: slot.offsetTop,
        width: slot.offsetWidth,
        height: slot.offsetHeight,
      })),
      { x: 0, y: 0, width: screen.clientWidth, height: screen.clientHeight },
    ];
    let frames = measure();
    let previous = -1;
    const paint = (p: number) => {
      const position =
        smoothStep(1.752, 1.856, p) +
        smoothStep(2.16, 2.245, p) +
        smoothStep(2.465, 2.545, p) +
        smoothStep(3.053, 3.17, p);
      if (position === previous) return;
      previous = position;
      const index = Math.min(Math.floor(position), frames.length - 2);
      const from = frames[index];
      const to = frames[index + 1];
      const mix = (key: keyof typeof from) =>
        from[key] + (to[key] - from[key]) * (position - index);
      image.style.transform = `translate3d(${mix('x')}px,${mix('y')}px,0)`;
      image.style.borderRadius = `${3.85 * Math.min(1, position, 4 - position)}cqw`;
      image.style.width = `${mix('width')}px`;
      image.style.height = `${mix('height')}px`;
    };
    const observer = new ResizeObserver(() => {
      frames = measure();
      previous = -1;
      paint(progress.get());
    });
    observer.observe(screen);
    for (const slot of slots) {
      observer.observe(slot);
      if (slot.parentElement) observer.observe(slot.parentElement);
    }
    paint(progress.get());
    const unsubscribe = progress.on('change', paint);
    return () => {
      observer.disconnect();
      unsubscribe();
    };
  }, [progress]);
  return <img ref={photo} className="mention-trip-photo" src={lake} alt="" draggable={false} />;
}

function PostToolbar() {
  return (
    <div className="mention-social-bar">
      <span className="mention-glass">
        <RiArrowLeftLine />
      </span>
      <strong>Post</strong>
      <span className="mention-glass">
        <RiEqualizerLine />
      </span>
    </div>
  );
}

function ReplyBar({ handle, progress }: { handle: string } & StoryProps) {
  const writing = useWriting(progress, 2.76, 2.845, reply);
  const ink = useTransform(progress, (p) => smoothStep(2.755, 2.77, p) - smoothStep(2.875, 2.9, p));
  const press = usePress(progress, 2.85, 2.872, 2.904);
  return (
    <motion.div
      className="mention-reply-bar"
      style={{ '--sending': ink, '--press': press } as MotionStyle}
    >
      <img src={sol.avatar} alt="" />
      <span>{`Reply to @${handle}`}</span>
      <motion.span>{writing}</motion.span>
      <RiArrowRightUpLine />
    </motion.div>
  );
}

function Translation({ progress }: StoryProps) {
  const { locale, t } = useTranslation();
  const source = locale === 'ja' ? 'The lake looks like a little piece of sky.' : japanese;
  const opacity = useTransform(
    progress,
    (p) => smoothStep(1.769, 1.85, p) - smoothStep(2.16, 2.21, p),
  );
  const original = useTransform(progress, (p) => 1 - smoothStep(1.967, 2.007, p));
  const translated = usePhase(progress, 2.002, 2.052);
  const press = usePress(progress, 1.914, 1.95, 1.987);
  const active = usePhase(progress, 1.925, 1.97);
  return (
    <motion.div
      className="mention-translation"
      style={{ opacity, '--press': press, '--translated': active } as MotionStyle}
    >
      <PostToolbar />
      <div className="mention-focal">
        <MentionPostCard
          post={{
            ...sora,
            time: '8m',
            text: source,
            likes: 42,
            replies: 1,
            lang: locale === 'ja' ? 'en' : 'ja',
          }}
        >
          <motion.span style={{ opacity: original }}>{source}</motion.span>
          <motion.span lang={locale} dir="auto" style={{ opacity: translated }}>
            {t('mentionTour.translationSample')}
          </motion.span>
          <span className="mention-photo-slot" />
        </MentionPostCard>
      </div>
      <MentionPostCard
        post={{ ...kai, time: '3m', text: 'That blue was worth the climb.', likes: 4 }}
      />
      <ReplyBar handle={sora.handle} progress={progress} />
    </motion.div>
  );
}

function NewPost({ progress }: StoryProps) {
  const opacity = useTransform(
    progress,
    (p) => smoothStep(2.199, 2.242, p) - smoothStep(2.465, 2.51, p),
  );
  const writing = useWriting(progress, 2.224, 2.272, dip);
  const invite = usePress(progress, 2.275, 2.293, 2.32);
  const chosen = usePhase(progress, 2.398, 2.438);
  const publish = usePress(progress, 2.441, 2.461, 2.488);
  return (
    <motion.div className="mention-compose" style={{ opacity }}>
      <div className="mention-social-bar">
        <span className="mention-glass">
          <RiCloseLine />
        </span>
        <strong>New post</strong>
        <span className="mention-glass">
          <RiMoreFill />
          <RiDraftLine />
          <RiDeleteBinLine />
        </span>
      </div>
      <div className="mention-compose-body">
        <img src={sol.avatar} alt="" />
        <strong>{sol.name}</strong>
        <motion.p>{writing}</motion.p>
        <span className="mention-photo-slot" />
        <motion.div className="mention-compose-credit" style={{ '--press': invite } as MotionStyle}>
          <RiUserAddLine />
          Invite collaborators
          <motion.span style={{ opacity: chosen }}>
            <img src={kai.avatar} alt="" />
            {kai.name}
          </motion.span>
        </motion.div>
      </div>
      <div className="mention-compose-footer">
        <RiGlobalLine /> Everyone
        <motion.strong style={{ '--press': publish } as MotionStyle}>Post</motion.strong>
      </div>
    </motion.div>
  );
}

function InviteSheet({ progress }: StoryProps) {
  const open = useTransform(
    progress,
    (p) => smoothStep(2.29, 2.345, p) - smoothStep(2.399, 2.449, p),
  );
  const y = useTransform(open, [0, 1], ['101%', '0%']);
  const veil = useTransform(open, [0, 1], [0, 0.42]);
  const query = useWriting(progress, 2.32, 2.341, kai.name);
  const result = usePhase(progress, 2.334, 2.359);
  const tap = usePress(progress, 2.357, 2.376, 2.398);
  const chosen = usePhase(progress, 2.37, 2.389);
  return (
    <>
      <motion.div className="mention-compose-veil" style={{ opacity: veil }} />
      <motion.div className="mention-compose-people" style={{ y }}>
        <strong>Invite collaborators</strong>
        <div>
          <RiSearchLine /> <motion.span>{query}</motion.span>
        </div>
        <motion.div
          className="mention-compose-result"
          style={{ opacity: result, '--press': tap } as MotionStyle}
        >
          <img src={kai.avatar} alt="" />
          <span>
            <strong>{kai.name}</strong>
            <small>{`@${kai.handle}`}</small>
          </span>
          <motion.span style={{ opacity: chosen }}>
            <RiCheckLine />
          </motion.span>
        </motion.div>
      </motion.div>
    </>
  );
}

function TripThread({ progress }: StoryProps) {
  const opacity = useTransform(
    progress,
    (p) => smoothStep(2.498, 2.545, p) - smoothStep(3.024, 3.089, p),
  );
  const byline = usePhase(progress, 2.511, 2.556);
  const accepted = useTransform(
    progress,
    (p) => smoothStep(2.526, 2.57, p) - smoothStep(2.638, 2.682, p),
  );
  const question = usePhase(progress, 2.674, 2.748);
  const answer = usePhase(progress, 2.88, 2.969);
  return (
    <motion.div className="mention-thread" style={{ opacity, '--byline': byline } as MotionStyle}>
      <PostToolbar />
      <div className="mention-focal">
        <MentionPostCard post={{ ...sol, time: 'now', text: dip }} coauthor={kai}>
          {dip}
          <span className="mention-photo-slot" data-thread-photo />
        </MentionPostCard>
      </div>
      <motion.div
        className="mention-accepted"
        style={{ opacity: accepted, '--arrival': accepted } as MotionStyle}
      >
        <RiCheckLine /> {`${kai.name} accepted your invitation`}
      </motion.div>
      <motion.div
        className="mention-exchange"
        style={{ opacity: question, '--arrival': question, '--answer': answer } as MotionStyle}
      >
        <MentionPostCard
          post={{
            ...mia,
            time: 'now',
            federated: true,
            text: 'How cold are we talking?',
          }}
        />
        <motion.div style={{ opacity: answer }}>
          <MentionPostCard post={{ ...sol, time: 'now', text: reply }} />
        </motion.div>
      </motion.div>
      <ReplyBar handle={sol.handle} progress={progress} />
    </motion.div>
  );
}

export default function SocialStory({ progress }: StoryProps) {
  const opacity = usePhase(progress, 1.732, 1.785);
  return (
    <motion.div className="mention-social" style={{ opacity }}>
      <Translation progress={progress} />
      <div className="mention-collab">
        <NewPost progress={progress} />
        <TripThread progress={progress} />
      </div>
      <TripPhoto progress={progress} />
      <InviteSheet progress={progress} />
    </motion.div>
  );
}
