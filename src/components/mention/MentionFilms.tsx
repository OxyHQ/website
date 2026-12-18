import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { motion, useTransform, type MotionStyle, type MotionValue } from 'framer-motion';
import { RiArrowLeftSLine } from '@oxy.so/bloom/icons/RiArrowLeftSLine';
import { RiCameraLine } from '@oxy.so/bloom/icons/RiCameraLine';
import { RiMoreFill } from '@oxy.so/bloom/icons/RiMoreFill';
import { RiMusic2Line } from '@oxy.so/bloom/icons/RiMusic2Line';
import { RiFullscreenLine } from '@oxy.so/bloom/icons/RiFullscreenLine';
import { RiVolumeMuteLine } from '@oxy.so/bloom/icons/RiVolumeMuteLine';
import { RiArrowDownSLine } from '@oxy.so/bloom/icons/RiArrowDownSLine';
import { RiPlayFill } from '@oxy.so/bloom/icons/RiPlayFill';
import { PhoneStatus } from '../brand/PhoneFrame';
import { recipeStyle } from '../brand/recipe-style';
import lake from '../../assets/mention/lake.webp';
import { profiles, watchPost } from './data';
import { smoothStep } from './tour';
import WatchDetail from './WatchDetail';
import './MentionFilms.css';

type FilmProps = { progress: MotionValue<number>; animate: boolean };

const mediaTheme = recipeStyle('mono', 'dark');
const valley = '/images/landing/hero-panel';
const clouds = '/images/landing/hero-panel-14953520';

// Start loading just before each shot. Leave a still frame when scrubbing
// stops, the document is hidden or playback isn't available.
function Footage({
  progress,
  animate,
  start,
  end,
  source,
  poster,
}: FilmProps & { start: number; end: number; source: string; poster: string }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = video.current;
    if (!el || !animate) return;
    let idle: ReturnType<typeof setTimeout>;
    let blocked = false;
    const stop = () => {
      clearTimeout(idle);
      el.pause();
    };
    const update = () => {
      const p = progress.get();
      if (blocked || document.hidden || p < start || p >= end) {
        if (!el.paused) stop();
        return;
      }
      if (!el.src)
        el.src = source + (el.canPlayType('video/webm; codecs="vp9"') ? '.webm' : '.mp4');
      if (el.paused) {
        void el.play().catch((error: unknown) => {
          // An interrupted play can resume when scrolling back into range.
          // Keep the poster on autoplay denial or an unsupported codec.
          blocked = !(error instanceof DOMException && error.name === 'AbortError');
        });
      }
      clearTimeout(idle);
      idle = setTimeout(stop, 4000);
    };
    const unsubscribe = progress.on('change', update);
    document.addEventListener('visibilitychange', update);
    update();
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', update);
      stop();
    };
  }, [animate, progress, start, end, source]);
  if (!animate) return <img className="mention-footage" src={poster} alt="" />;
  return (
    <video
      className="mention-footage"
      poster={poster}
      ref={video}
      muted
      playsInline
      loop
      preload="none"
      disablePictureInPicture
      aria-hidden
    />
  );
}

// Measure from the end of the scrolled list in layout coordinates. Both
// ends of the shared element stay inside the same transformed display.
export function WatchVideo({
  progress,
  animate,
  feed,
}: FilmProps & { feed: RefObject<HTMLDivElement | null> }) {
  const frame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const panel = frame.current;
    const player = panel?.querySelector<HTMLElement>('.mention-watch-video');
    const list = feed.current;
    const viewport = list?.parentElement;
    const screen = viewport?.parentElement;
    const poster = list?.lastElementChild?.querySelector<HTMLElement>('.mention-media');
    if (!animate || !panel || !player || !list || !viewport || !screen || !poster) return;
    const measure = () => {
      if (!screen.clientWidth) return;
      // Store only the feed coordinates on resize. A late measurement after
      // opening #watch must never replace the current animation position.
      const y = viewport.offsetTop + viewport.clientHeight - list.offsetHeight + poster.offsetTop;
      const dy = y - player.offsetTop;
      const shrink = 1 - poster.offsetWidth / screen.clientWidth;
      panel.style.setProperty('--poster-x', `${poster.offsetLeft}px`);
      panel.style.setProperty('--poster-y', `${dy}px`);
      panel.style.setProperty('--poster-shrink', String(shrink));
      // The top of the details is the moving bottom edge of this very video.
      panel.style.setProperty('--details-y', `${dy - player.offsetHeight * shrink}px`);
    };
    const observer = new ResizeObserver(measure);
    for (const element of [list, viewport, poster, screen]) observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [animate, feed]);
  const atPost = useTransform(progress, (p) => 1 - smoothStep(1, 1.13, p));
  const opacity = useTransform(progress, [0.9, 0.945, 1.78, 1.81], [0, 1, 1, 0]);
  const scale = useTransform(progress, [1, 1.019, 1.047], [1, 0.84, 1]);
  const borderRadius = useTransform(progress, [1, 1.13], ['4.8cqw', '0cqw']);
  const play = useTransform(progress, [1.01, 1.043], [1, 0]);
  const controls = useTransform(progress, [1.08, 1.14, 1.35, 1.44], [0, 1, 1, 0]);
  return (
    <motion.div
      ref={frame}
      className="mention-watch"
      style={{ '--at-post': atPost, opacity } as MotionStyle}
    >
      <motion.div className="mention-watch-video" style={{ ...mediaTheme, borderRadius }}>
        <Footage
          progress={progress}
          animate={animate}
          source={valley}
          poster={animate ? watchPost.image.src : lake}
          start={1}
          end={1.86}
        />
        <motion.span
          className="mention-video-play"
          style={{ opacity: play, scale, transformOrigin: 'center' }}
        >
          <RiPlayFill />
        </motion.span>
        <motion.div className="mention-video-controls" style={{ opacity: controls }}>
          <RiArrowDownSLine />
          <div>
            <RiVolumeMuteLine />
            <span>0:34</span>
            <RiFullscreenLine />
          </div>
        </motion.div>
      </motion.div>
      <WatchDetail progress={progress} />
    </motion.div>
  );
}

function ReelInterface({ skyClip }: { skyClip: boolean }) {
  const author = skyClip ? profiles.skyClub : profiles.sol;
  return (
    <div className="mention-reel-ui">
      <div className="mention-reel-rail">
        <i className="mention-like" />
        <span>{skyClip ? '319' : '847'}</span>
        <i className="mention-reply" />
        <span>{skyClip ? '18' : '52'}</span>
        <i className="mention-repost" />
        <span>{skyClip ? '9' : '24'}</span>
        <i className="mention-send" />
        <RiMoreFill />
      </div>
      <div className="mention-reel-credits">
        <div>
          <img src={author.avatar} alt="" />
          <strong>{author.name}</strong>
          <span>Follow</span>
        </div>
        <p>{skyClip ? 'Above the clouds.' : 'Above the valley.'}</p>
        <small>
          <RiMusic2Line />
          {author.name} · Original audio
        </small>
      </div>
    </div>
  );
}

export function Clips({ progress, animate }: FilmProps) {
  const opacity = useTransform(progress, (p) => smoothStep(3.15, 3.211, p));
  const firstControls = useTransform(progress, (p) => smoothStep(3.18, 3.25, p));
  const swipe = useTransform(progress, (p) => `${-100 * smoothStep(3.285, 3.42, p)}%`);
  const chrome = useTransform(progress, [3.46, 3.6], [1, 0]);
  const ui = useTransform(progress, (p) => (p < 3.6 ? 'block' : 'none'));
  const shade = useTransform(progress, [3.61, 3.84], [0, 0.78]);
  const open = useTransform(progress, (p) => smoothStep(3.6, 3.81, p));
  return (
    <motion.div
      aria-hidden
      className="mention-reels"
      style={{ ...mediaTheme, opacity, '--open': open, '--reel-ui': ui } as MotionStyle}
    >
      <motion.div className="mention-reel-strip" style={{ y: swipe }}>
        {/* The lake fills the phone from the thread. The next clip opens
            onto the same clouds that have framed the tour since the intro. */}
        <div className="mention-reel">
          <Footage
            progress={progress}
            animate={animate}
            source={valley}
            poster={lake}
            start={3.04}
            end={3.42}
          />
          <motion.div style={{ opacity: firstControls }}>
            <ReelInterface skyClip={false} />
          </motion.div>
        </div>
        <div className="mention-reel">
          <Footage
            progress={progress}
            animate={animate}
            source={clouds}
            poster={`${clouds}-poster.webp`}
            start={3.28}
            end={4.01}
          />
          <motion.div style={{ opacity: chrome }}>
            <ReelInterface skyClip />
          </motion.div>
          <motion.div className="mention-reel-shade" style={{ opacity: shade }} />
        </div>
      </motion.div>
      <motion.div className="mention-reel-status" style={{ opacity: chrome }}>
        <PhoneStatus />
        <div className="mention-reel-heading">
          <RiArrowLeftSLine />
          <strong>Clips</strong>
          <RiCameraLine />
        </div>
      </motion.div>
    </motion.div>
  );
}
