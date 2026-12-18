import { RiArchiveLine } from '@oxy.so/bloom/icons/RiArchiveLine';
import { RiArrowGoBackLine } from '@oxy.so/bloom/icons/RiArrowGoBackLine';
import { RiArrowLeftLine } from '@oxy.so/bloom/icons/RiArrowLeftLine';
import { RiDeleteBinLine } from '@oxy.so/bloom/icons/RiDeleteBinLine';
import { RiMoreFill } from '@oxy.so/bloom/icons/RiMoreFill';
import { easeInOut, motion, type MotionValue, useTransform } from 'framer-motion';
import './InboshScreen.css';

// The first unread message in Today's Brief, illustrated with local sample content.
const message = {
  subject: 'A little green for your weekend',
  sender: 'Community garden',
  initials: 'Cg',
  time: '8:50 AM',
  recipient: 'to me',
  invitation: 'Join us in the garden this Saturday at 10 for our spring seed swap.',
  detail:
    'We’ve saved seeds from last summer’s sunflowers. Bring a few of your own or just come by and pick out something to grow.',
  signoff: 'The garden crew',
  reply: 'Reply',
};

export default function InboshScreen({ progress }: { progress: MotionValue<number> }) {
  const opened = useTransform(progress, [0.15, 0.67], [0, 1], { ease: easeInOut });
  const inboxX = useTransform(opened, [0, 1], ['0%', '-25%']);
  const dim = useTransform(opened, [0, 1], [1, 0.45]);
  const messageX = useTransform(opened, [0, 1], ['100%', '0%']);

  return (
    <div className="inbosh-preview">
      <motion.img
        fetchPriority="low"
        src="/images/screenshots/inbox-mobile.png"
        width={880}
        height={1760}
        alt=""
        draggable={false}
        style={{ x: inboxX, opacity: dim }}
      />
      <motion.div className="inbosh-message" style={{ x: messageX }}>
        <div className="inbosh-tools">
          <span>
            <RiArrowLeftLine fill="currentColor" />
          </span>
          <span>
            <RiArchiveLine fill="currentColor" />
            <RiDeleteBinLine fill="currentColor" />
            <RiMoreFill fill="currentColor" />
          </span>
        </div>
        <strong>{message.subject}</strong>
        <div className="inbosh-sender">
          <span>{message.initials}</span>
          <div>
            <b>{message.sender}</b>
            <small>{message.recipient}</small>
          </div>
          <small>{message.time}</small>
        </div>
        <Garden />
        <div>{message.invitation}</div>
        <div>{message.detail}</div>
        <div>{message.signoff}</div>
        <div className="inbosh-reply">
          <RiArrowGoBackLine fill="currentColor" />
          {message.reply}
        </div>
      </motion.div>
    </div>
  );
}

function Garden() {
  return (
    <svg
      className="inbosh-garden"
      aria-hidden="true"
      viewBox="0 0 200 100"
      preserveAspectRatio="xMidYMid slice"
    >
      <circle cx="144" cy="30" r="18" fill="var(--chart-7)" />
      <path d="M0 95Q90 24 200 78V100H0Z" fill="var(--chart-4)" />
      <path d="M0 58Q65 55 200 100H0Z" fill="var(--chart-8)" />
      {[54, 27, 43, 66, 52].map((y, i) => (
        <g key={y} transform={`translate(${10 + 42 * i} ${y})`}>
          <path
            d="M0 80V0M0 50q0-24 20-24Q20 44 0 50M0 65q0-24-20-24Q-20 59 0 65"
            stroke="var(--card)"
            fill="var(--card)"
            strokeWidth="2"
          />
          <path
            d="M0-7C-22-29-27 3-10 1C-31 20-1 27 0 9C4 29 29 15 10 1C32 0 19-29 0-7"
            fill={i % 2 ? 'var(--chart-6)' : 'var(--foreground)'}
          />
          <circle r="6" fill="var(--chart-7)" />
        </g>
      ))}
    </svg>
  );
}
