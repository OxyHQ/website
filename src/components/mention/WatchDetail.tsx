import { motion, useTransform, type MotionValue } from 'framer-motion';
import { RiAddLine } from '@oxy.so/bloom/icons/RiAddLine';
import { RiArrowDownSLine } from '@oxy.so/bloom/icons/RiArrowDownSLine';
import { RiArrowLeftLine } from '@oxy.so/bloom/icons/RiArrowLeftLine';
import { RiFileCopyLine } from '@oxy.so/bloom/icons/RiFileCopyLine';
import { RiMicLine } from '@oxy.so/bloom/icons/RiMicLine';
import { RiMoreFill } from '@oxy.so/bloom/icons/RiMoreFill';
import { RiNotification3Line } from '@oxy.so/bloom/icons/RiNotification3Line';
import { RiShare2Line } from '@oxy.so/bloom/icons/RiShare2Line';
import { RiSparklingFill } from '@oxy.so/bloom/icons/RiSparklingFill';
import { RiVolumeUpLine } from '@oxy.so/bloom/icons/RiVolumeUpLine';
import { profiles, watchPost } from './data';
import { smoothStep } from './tour';
import './WatchDetail.css';

type SceneProps = { progress: MotionValue<number> };

function AskAboutVideo({ progress }: SceneProps) {
  const y = useTransform(progress, (p) => `${101 * (1 - smoothStep(1.361, 1.46, p))}%`);
  const shade = useTransform(progress, [1.348, 1.436], [0, 0.56]);
  const sent = useTransform(progress, [1.445, 1.482], [0, 1]);
  const rise = useTransform(progress, (p) => `${12 * (1 - smoothStep(1.445, 1.512, p))}cqw`);
  const pop = useTransform(progress, [1.445, 1.512], [0.92, 1]);
  // Keep the final line breaks from the first frame. Successive phrases
  // develop in place, like the answer streaming in beneath a sent question.
  const first = useTransform(progress, [1.505, 1.54], [0, 1]);
  const second = useTransform(progress, [1.535, 1.593], [0, 1]);
  const third = useTransform(progress, [1.59, 1.65], [0, 1]);
  const done = useTransform(progress, [1.648, 1.683], [0, 1]);
  return (
    <>
      <motion.div className="mention-watch-shade" style={{ opacity: shade }} />
      <motion.div className="mention-gemies-sheet" style={{ y }}>
        <div className="mention-gemies-header">
          <RiArrowLeftLine />
          <strong>
            <img src="/images/apps/gemies.png" alt="" />
            Gemies
          </strong>
          <RiMoreFill />
        </div>
        <motion.div
          className="mention-gemies-question"
          style={{ opacity: sent, y: rise, scale: pop }}
        >
          How does this shot show depth?
        </motion.div>
        <p>
          <motion.span style={{ opacity: first }}>Watch the treetops. </motion.span>
          <motion.span style={{ opacity: second }}>
            They sweep past while the distant peaks barely move.{' '}
          </motion.span>
          <motion.span style={{ opacity: third }}>
            That difference in apparent speed is called parallax.
          </motion.span>
        </p>
        <motion.div className="mention-gemies-actions" style={{ opacity: done }}>
          <RiFileCopyLine />
          <RiVolumeUpLine />
        </motion.div>
        <div className="mention-gemies-composer">
          <RiAddLine />
          Ask Gemies…
          <RiMicLine />
        </div>
      </motion.div>
    </>
  );
}

// Mention's WatchVideoDetails, below the shared movie frame. The sparkle
// opens the conversation over the details, leaving the video in sight.
export default function WatchDetail({ progress }: SceneProps) {
  const details = useTransform(progress, [1.008, 1.063], [0, 1]);
  const scale = useTransform(progress, [1.328, 1.353, 1.382], [1, 0.84, 1]);
  return (
    <motion.div className="mention-watch-detail" style={{ opacity: details }}>
      <strong className="mention-watch-title">Above the valley</strong>
      <div className="mention-watch-channel">
        <img src={watchPost.avatar} alt="" />
        <div>
          <strong>{watchPost.name}</strong>
          <small>@{watchPost.handle}</small>
        </div>
        <span>Follow</span>
        <RiNotification3Line />
      </div>
      <div className="mention-watch-actions">
        <span>
          <i className="mention-like" />
          {watchPost.likes}
        </span>
        <span>
          <RiShare2Line />
          Share
        </span>
        <motion.span className="mention-watch-ask" style={{ scale }}>
          <RiSparklingFill />
        </motion.span>
        <span>
          <i className="mention-save" />
          Save
        </span>
        <span>
          <RiMoreFill />
        </span>
      </div>
      <div className="mention-watch-card">
        <strong>1,248 views · 1 hour ago · 9 boosts</strong>
        <p>One flight over the valley. Look for the little blue lake tucked between the trees.</p>
      </div>
      <div className="mention-watch-card">
        <div className="mention-watch-replies">
          <strong>Replies</strong> {watchPost.replies} <RiArrowDownSLine />
        </div>
        <div className="mention-watch-reply">
          <img src={profiles.laia.avatar} alt="" />I missed the lake the first time!
        </div>
      </div>
      <div className="mention-watch-next">
        <img src="/images/landing/hero-panel-14953520-poster.webp" alt="" />
        <span>0:22</span>
      </div>
      <AskAboutVideo progress={progress} />
    </motion.div>
  );
}
