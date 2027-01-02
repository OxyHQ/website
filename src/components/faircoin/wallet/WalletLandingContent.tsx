import { useFairCoinHeader } from '../useFairCoinHeader';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useFairCoinCopy, useFairCoinHref } from '../copy';
import { Link } from '../../../lib/navigation';
import { FAIRWALLET_WEB_URL } from '../../../lib/faircoin-links';
import ExplorerStats from '../cash/ExplorerStats';
import FairCoinSculpture from '../coin/FairCoinSculpture';
import { BrandScope } from '../../../theme/BrandScope';
import FaqSection, { FAQ_SURFACE } from '../../sections/FaqSection';
import WalletScenes from './WalletScenes';
import { WalletHero } from './WalletHero';
import './wallet.css';

const features = ['send', 'receive', 'activity', 'pockets', 'lock'] as const;
const security = ['review', 'recovery', 'unlock'] as const;

function WalletFeatures() {
  const { walletPage: copy } = useFairCoinCopy();
  return (
    <div className="wallet-feature-list container">
      {features.map((scene) => (
        <section key={scene} data-wallet-feature={scene}>
          <div>
            <h2 className={scene === 'send' ? 'text-section' : 'text-heading-lg-fluid'}>
              {copy.features[scene].title}
            </h2>
            <p className="text-body-lg text-muted-foreground">{copy.features[scene].body}</p>
          </div>
          <WalletScenes scene={scene} />
        </section>
      ))}
    </div>
  );
}

function WalletSecurity() {
  const { walletPage: copy } = useFairCoinCopy();
  return (
    <section id="wallet-security" className="wallet-band bg-background">
      <div className="container">
        <div className="wallet-pair">
          <h2 className="text-section">{copy.securityTitle}</h2>
          <a className="wallet-more" href="#wallet-questions">
            {copy.learnSecurity}
            <RiArrowRightLine aria-hidden width={20} height={20} fill="currentColor" />
          </a>
        </div>
        <div className="wallet-triptych">
          {security.map((scene) => (
            <div key={scene}>
              <WalletScenes scene={scene} square />
              <h3 className="text-intro font-medium">{copy[scene]}</h3>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function WalletExplore() {
  const { walletPage: copy } = useFairCoinCopy();
  const href = useFairCoinHref();
  return (
    <section className="wallet-band container">
      <h2 className="text-section">{copy.exploreTitle}</h2>
      <div className="wallet-triptych">
        {(['home', 'buy', 'bridge'] as const).map((art) => (
          <div key={art}>
            {art === 'bridge' ? (
              <WalletScenes scene="bridge" square />
            ) : (
              <div className="faircoin-editorial-dark wallet-illustration bg-primary-foreground text-foreground">
                {art === 'home' ? (
                  <div data-faircoin-signature className="wallet-signature">
                    <FairCoinSculpture pose="signature" className="relative size-full" />
                  </div>
                ) : (
                  <FairCoinSculpture className="absolute inset-[16%]" />
                )}
              </div>
            )}
            <h3 className="text-intro font-medium">{copy.explore[art].label}</h3>
            <Link className="wallet-more" to={href(art === 'home' ? '/' : `/${art}/`)}>
              {copy.explore[art].cta}
              <RiArrowRightLine aria-hidden width={19} height={19} fill="currentColor" />
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function WalletLandingContent({
  onToneChange,
}: {
  onToneChange: (dark: boolean) => void;
}) {
  const page = useFairCoinHeader(onToneChange);
  const { walletPage: copy, closingTitle } = useFairCoinCopy();
  return (
    <div
      ref={page}
      data-wallet-landing
      className="faircoin-editorial bg-card font-sans text-foreground"
    >
      <WalletHero />
      <WalletFeatures />
      <WalletSecurity />
      <FaqSection
        className={`faircoin-editorial ${FAQ_SURFACE}`}
        id="wallet-questions"
        title={copy.faqTitle}
        items={copy.faq.map(([question, answer]) => ({ question, answer }))}
      />
      <WalletExplore />
      <BrandScope className="faircoin-editorial-dark">
        <section
          data-faircoin-dark
          id="wallet-download"
          className="faircoin-editorial-dark wallet-band bg-surface text-foreground"
        >
          <div className="container">
            <h2 className="text-section">{closingTitle.join(' ')}</h2>
            <p className="wallet-release text-body-lg text-muted-foreground">{copy.note}</p>
            <ExplorerStats ctaHref={FAIRWALLET_WEB_URL} ctaLabel={copy.getWallet} />
          </div>
        </section>
      </BrandScope>
    </div>
  );
}
