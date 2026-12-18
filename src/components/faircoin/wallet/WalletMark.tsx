import { useId } from 'react';

/** The two strokes meet in a single soft join. The pearl stroke and dot stay separate. */
export function WalletMark() {
  const id = useId();
  const green = `url(#${id}-green)`;
  const pearl = `url(#${id}-pearl)`;
  const polish = `url(#${id}-polish)`;
  return (
    <svg aria-hidden="true" data-wallet-logo="" viewBox="0 0 390 214" className="wallet-mark">
      <defs>
        <linearGradient id={`${id}-green`} x1=".45" y1="0" x2=".75" y2="1">
          <stop stopColor="#e1ff95" />
          <stop offset=".24" stopColor="#b9fc51" />
          <stop offset=".68" stopColor="#82e435" />
          <stop offset="1" stopColor="#51a81e" />
        </linearGradient>
        <linearGradient id={`${id}-pearl`} x1=".35" y1="0" x2=".65" y2="1">
          <stop stopColor="#ffffff" />
          <stop offset=".4" stopColor="#eef3fb" />
          <stop offset=".78" stopColor="#c4cfde" />
          <stop offset="1" stopColor="#f6faff" />
        </linearGradient>
        <linearGradient id={`${id}-polish`} x2=".2" y2="1">
          <stop stopColor="white" />
          <stop offset=".5" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="white" stopOpacity=".5" />
        </linearGradient>
        <path id={`${id}-left`} d="M52 96 L90 161 L160 52" />
        <path id={`${id}-right`} d="M226 161 L290 52" />
      </defs>
      <g strokeLinecap="round" strokeLinejoin="round" fill="none">
        {['left', 'right'].map((side, i) => (
          <g key={side}>
            <use href={`#${id}-${side}`} stroke={i ? pearl : green} strokeWidth="101" />
            <use href={`#${id}-${side}`} stroke={polish} strokeWidth="97" />
            <use href={`#${id}-${side}`} stroke={i ? pearl : green} strokeWidth="91" />
          </g>
        ))}
        <circle cx="343" cy="165" r="43" fill={pearl} stroke={polish} strokeWidth="3" />
      </g>
    </svg>
  );
}
