import { RiArrowDownSLine } from '@oxy.so/bloom/icons/RiArrowDownSLine';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { Link } from '../../../lib/navigation';
import { CoinRelief } from '../coin/CoinRelief';
import { useFairCoinCopy, useFairCoinHref } from '../copy';
import type { PhoneScreen } from './LandingPhone';
import './wallet-chapter.css';

const screens = ['pockets', 'send', 'security'] as const;

// Keep the same two apertures as the larger coin that falls into view next.
function WalletIllustration({ screen }: { screen: (typeof screens)[number] }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="wallet-vignette"
      viewBox="0 0 56 56"
      fill="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {screen === 'pockets' ? (
        <g transform="rotate(-8 28 28)">
          <rect x="6" y="16" width="44" height="23" rx="7" fill="var(--primary)" />
          <g className="wallet-inlay wallet-deposit">
            <svg aria-hidden="true" x="14" y="1" width="30" height="30">
              <CoinRelief />
            </svg>
          </g>
          <path d="M6 21 Q28 27 50 21 V37 Q50 43 44 45 L32 50 Q28 52 24 50 L12 45 Q6 43 6 37Z" />
          <path
            d="M11 29 V37 Q11 39 14 41 L28 46 L42 41 Q45 39 45 37 V29"
            fill="none"
            stroke="var(--surface)"
            strokeDasharray="2 3"
            strokeWidth="1.5"
          />
        </g>
      ) : screen === 'send' ? (
        <>
          <path
            d="M8 34 Q8 9 38 13"
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray="1 6"
            fill="none"
          />
          <path d="M33 5 L43 13 L33 21" stroke="currentColor" strokeWidth="4" fill="none" />
          <g className="wallet-inlay wallet-transfer">
            <svg aria-hidden="true" x="11" y="19" width="35" height="35">
              <CoinRelief />
            </svg>
          </g>
        </>
      ) : (
        <>
          <path
            className="wallet-inlay wallet-shackle"
            d="M16 25 V18 A12 12 0 1 1 40 18 V19"
            stroke="currentColor"
            strokeWidth="6"
            fill="none"
          />
          <rect x="7" y="23" width="42" height="28" rx="10" />
          <svg aria-hidden="true" x="16" y="25" width="24" height="24">
            <CoinRelief />
          </svg>
        </>
      )}
    </svg>
  );
}

export default function WalletChapter({
  screen,
  onSelect,
  paused,
}: {
  screen: PhoneScreen;
  onSelect: (screen: PhoneScreen) => void;
  paused: boolean;
}) {
  const { landing } = useFairCoinCopy();
  const href = useFairCoinHref();
  return (
    <section id="wallet" className="currency-wallet layout-px-bleed">
      <div className="currency-wallet-intro">
        <h2 className="text-heading-lg-fluid">{landing.wallet.title}</h2>
        <p className="text-body-lg">{landing.wallet.body}</p>
        <Link className="currency-more" to={href('/wallet/')}>
          {landing.wallet.cta}
          <RiArrowRightLine aria-hidden width={19} height={19} fill="currentColor" />
        </Link>
      </div>
      <div className="currency-controls" data-static={paused || undefined}>
        {screens.map((key) => {
          const open = screen === key;
          const detailId = `${key}-detail`;
          return (
            <div key={key}>
              <h3 className="text-intro">
                <button
                  type="button"
                  id={key}
                  onClick={() => onSelect(open ? 'wallet' : key)}
                  aria-expanded={open}
                  aria-controls={detailId}
                >
                  <WalletIllustration screen={key} />
                  <span>{landing[key].title}</span>
                  <RiArrowDownSLine width={20} height={20} fill="currentColor" aria-hidden />
                </button>
              </h3>
              <div className="wallet-panel-copy" inert={!open} id={detailId}>
                <p className="text-body-md">{landing[key].body}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
