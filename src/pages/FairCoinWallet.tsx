import { BrandScope } from '../theme/BrandScope';
import { useState } from 'react';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import SEO from '../components/SEO';
import WalletLandingContent from '../components/faircoin/wallet/WalletLandingContent';
import { isFairCoinHost } from '../lib/host';
import { useFairCoinCopy } from '../components/faircoin/copy';
import {
  useFairCoinDropdowns,
  useFairCoinFooterBrand,
  useFairCoinFooterColumns,
  useFairCoinFooterCopyright,
  useFairCoinFooterLegalLinks,
  useFairCoinNavCtaButtons,
  useFairCoinNavbarBrand,
  useFairCoinSimpleNavLinks,
} from '../lib/faircoin-chrome';

/**
 * `/wallet` (or `/faircoin/wallet` on oxy.so) — marketing landing for the
 * FAIRWallet app. Renders the shared Navbar/Footer chrome around
 * `WalletLandingContent`, which composes the send gallery, security, common
 * questions, related features and live network statistics.
 */
export default function FairCoinWalletPage() {
  const [darkHeader, setDarkHeader] = useState(false);
  const onFairCoinHost = isFairCoinHost();
  const navbarBrand = useFairCoinNavbarBrand();
  const dropdowns = useFairCoinDropdowns();
  const simpleNavLinks = useFairCoinSimpleNavLinks();
  const ctaButtons = useFairCoinNavCtaButtons();
  const footerBrand = useFairCoinFooterBrand();
  const footerColumns = useFairCoinFooterColumns();
  const footerLegalLinks = useFairCoinFooterLegalLinks();
  const footerCopyright = useFairCoinFooterCopyright();
  const { seo } = useFairCoinCopy();

  const rootClass =
    'faircoin-editorial flex min-h-screen max-w-screen flex-col overflow-x-clip pb-24 lg:pb-0 bg-card text-foreground';

  return (
    <BrandScope className={rootClass}>
      <div className={rootClass}>
        <SEO
          title={seo.walletTitle}
          description={seo.walletDescription}
          canonicalPath="/faircoin/wallet"
        />
        <Navbar
          transparent
          transparentOnScroll
          transparentOn={darkHeader ? 'dark' : 'light'}
          brand={navbarBrand}
          customDropdowns={dropdowns}
          customNavLinks={simpleNavLinks}
          ctaButtons={ctaButtons}
          hideAuth={onFairCoinHost}
          hideBanner={onFairCoinHost}
          hideLocalePicker={onFairCoinHost}
        />
        <main className="flex-1">
          <WalletLandingContent onToneChange={setDarkHeader} />
        </main>
        <Footer
          brand={footerBrand}
          columns={footerColumns}
          socialLinks={onFairCoinHost ? [] : undefined}
          legalLinks={footerLegalLinks}
          copyright={footerCopyright}
        />
      </div>
    </BrandScope>
  );
}
