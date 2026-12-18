import type { ComponentPropsWithRef, CSSProperties, ReactNode } from 'react';
import { motion, type MotionValue } from 'framer-motion';
import { RiWifiLine } from '@oxy.so/bloom/icons/RiWifiLine';
import bezel from '../../assets/phone-frame.png';
import './PhoneFrame.css';

type PhoneFrameProps = Omit<ComponentPropsWithRef<typeof motion.div>, 'children'> & {
  children: ReactNode;
  screenClassName?: string;
  screenStyle?: CSSProperties;
  statusLabel?: string;
  statusClassName?: string;
  overlay?: ReactNode;
  bezelOpacity?: MotionValue<number>;
};

export function PhoneStatus({ label, className = '' }: { label?: string; className?: string }) {
  return (
    <>
      <div className={`phone-status ${className}`.trim()}>
        <span>9:41{label && <small>{label}</small>}</span>
        <div>
          <i />
          <i />
          <i />
          <i />
          <RiWifiLine fill="currentColor" />
          <b />
        </div>
      </div>
      <span className={`phone-home-indicator ${className}`.trim()} />
    </>
  );
}

/** Non-interactive product preview. The ref and motion props target the full
 * handset. Overlays that can expand beyond the screen sit under the bezel. */
export function PhoneFrame({
  children,
  className = '',
  screenClassName = '',
  screenStyle,
  overlay,
  bezelOpacity,
  statusLabel,
  statusClassName,
  ...props
}: PhoneFrameProps) {
  return (
    <motion.div dir="ltr" {...props} className={`phone-frame ${className}`}>
      <div className={`phone-screen ${screenClassName}`} aria-hidden="true" style={screenStyle}>
        <PhoneStatus label={statusLabel} className={statusClassName} />
        {children}
      </div>
      {overlay}
      <motion.img
        className="phone-bezel"
        style={{ opacity: bezelOpacity }}
        src={bezel}
        alt=""
        width={500}
        height={1046}
        draggable={false}
      />
    </motion.div>
  );
}
