import type { ReactNode } from 'react';
import Navbar from '../../layout/Navbar';
import Footer from '../../layout/Footer';
import SEO, { type SEOProps } from '../../SEO';
import WagmiAppProvider from '../WagmiAppProvider';
import { isFairCoinHost } from '../../../lib/host';
import {
  useFairCoinDropdowns,
  useFairCoinFooterBrand,
  useFairCoinFooterColumns,
  useFairCoinFooterCopyright,
  useFairCoinFooterLegalLinks,
  useFairCoinNavCtaButtons,
  useFairCoinNavbarBrand,
  useFairCoinSimpleNavLinks,
} from '../../../lib/faircoin-chrome';

type BridgeLayoutProps = Pick<SEOProps, 'title' | 'description' | 'canonicalPath'> & {
  children: ReactNode;
};

// Keep the wallet provider inside the two lazy routes that use the bridge.
export default function BridgeLayout({ children, ...seo }: BridgeLayoutProps) {
  const onFairCoinHost = isFairCoinHost();
  const navbarBrand = useFairCoinNavbarBrand();
  const dropdowns = useFairCoinDropdowns();
  const simpleNavLinks = useFairCoinSimpleNavLinks();
  const ctaButtons = useFairCoinNavCtaButtons();
  const footerBrand = useFairCoinFooterBrand();
  const footerColumns = useFairCoinFooterColumns();
  const footerLegalLinks = useFairCoinFooterLegalLinks();
  const footerCopyright = useFairCoinFooterCopyright();

  const rootClass = `faircoin-surface${onFairCoinHost ? ' faircoin-theme' : ''} flex min-h-screen max-w-screen flex-col overflow-x-clip bg-background`;

  return (
    <div className={rootClass}>
      <SEO {...seo} />
      <Navbar
        brand={navbarBrand}
        customDropdowns={dropdowns}
        customNavLinks={simpleNavLinks}
        ctaButtons={ctaButtons}
        hideAuth={onFairCoinHost}
        hideBanner={onFairCoinHost}
        hideLocalePicker={onFairCoinHost}
      />
      <main className="flex-1">
        <WagmiAppProvider>{children}</WagmiAppProvider>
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
