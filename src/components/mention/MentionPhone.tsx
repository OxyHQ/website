import phoneFrame from '../../assets/mention/phone.png';

/** Captured at phone width from public mention.org pages; 780×1688, the frame's screen shape. */
export interface MentionScreenshot {
  src: string;
  alt: string;
}

interface MentionPhoneProps {
  screenshot: MentionScreenshot;
  loading?: 'eager' | 'lazy';
  className?: string;
}

/** A real Mention screen inside the iPhone frame. */
export default function MentionPhone({
  screenshot,
  loading = 'lazy',
  className = '',
}: MentionPhoneProps) {
  return (
    <div className={`relative w-[270px] shrink-0 ${className}`}>
      <img
        src={phoneFrame}
        alt=""
        width={500}
        height={1046}
        draggable={false}
        className="pointer-events-none relative z-10 w-full select-none drop-shadow-lg"
      />
      {/* The screen, as insets of the phone box measured from phone.png; its
          edges sit under the bezel. */}
      <img
        src={screenshot.src}
        alt={screenshot.alt}
        width={780}
        height={1688}
        loading={loading}
        draggable={false}
        className="absolute left-[5%] top-[2%] h-[93.5%] w-[90.6%] rounded-[13%/6%] object-cover object-top"
      />
    </div>
  );
}
