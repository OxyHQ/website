import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import SEO from '../components/SEO';
import TradeApp from '../components/faircoin/trade/TradeApp';
import WagmiAppProvider from '../components/faircoin/WagmiAppProvider';
import { isFairCoinHost } from '../lib/host';
import { FAIRCOIN_APP_SEO } from '../lib/faircoin-app-seo';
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

/** Editorial Buy / Sell page; TradeApp is the one-screen flow, signed in the reader's own wallet. */
export default function FairCoinBuyPage() {
  const onFairCoinHost = isFairCoinHost();
  const navbarBrand = useFairCoinNavbarBrand();
  const dropdowns = useFairCoinDropdowns();
  const simpleNavLinks = useFairCoinSimpleNavLinks();
  const ctaButtons = useFairCoinNavCtaButtons();
  const footerBrand = useFairCoinFooterBrand();
  const footerColumns = useFairCoinFooterColumns();
  const footerLegalLinks = useFairCoinFooterLegalLinks();
  const footerCopyright = useFairCoinFooterCopyright();

  const rootClass =
    'faircoin-editorial flex min-h-screen max-w-screen flex-col overflow-x-clip bg-card text-foreground';

  return (
    <div className={rootClass}>
      <SEO {...FAIRCOIN_APP_SEO.buy} />
      <Navbar
        transparent
        transparentOn="light"
        brand={navbarBrand}
        customDropdowns={dropdowns}
        customNavLinks={simpleNavLinks}
        ctaButtons={ctaButtons}
        hideAuth={onFairCoinHost}
        hideBanner={onFairCoinHost}
        hideLocalePicker={onFairCoinHost}
      />
      <main className="flex-1">
        <WagmiAppProvider>
          <TradeApp />
        </WagmiAppProvider>
      </main>
      <Footer
        brand={footerBrand}
        columns={footerColumns}
        socialLinks={onFairCoinHost ? [] : undefined}
        legalLinks={footerLegalLinks}
        copyright={footerCopyright}
      />
    </div>
  );
}
