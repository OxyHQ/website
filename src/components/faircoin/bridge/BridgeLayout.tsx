import type { ReactNode } from 'react';
import Navbar from '../../layout/Navbar';
import Footer from '../../layout/Footer';
import SEO, { type SEOProps } from '../../SEO';
import { BrandScope } from '../../../theme/BrandScope';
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
  editorial?: boolean;
};

export default function BridgeLayout({ children, editorial = false, ...seo }: BridgeLayoutProps) {
  const onFairCoinHost = isFairCoinHost();
  const navbarBrand = useFairCoinNavbarBrand();
  const dropdowns = useFairCoinDropdowns();
  const simpleNavLinks = useFairCoinSimpleNavLinks();
  const ctaButtons = useFairCoinNavCtaButtons();
  const footerBrand = useFairCoinFooterBrand();
  const footerColumns = useFairCoinFooterColumns();
  const footerLegalLinks = useFairCoinFooterLegalLinks();
  const footerCopyright = useFairCoinFooterCopyright();

  const surface = editorial
    ? 'faircoin-editorial'
    : `faircoin-surface${onFairCoinHost ? ' faircoin-theme' : ''}`;
  const rootClass = `${surface} flex min-h-screen max-w-screen flex-col overflow-x-clip bg-background`;

  return (
    <BrandScope className={editorial ? surface : ''}>
      <div className={rootClass}>
        <SEO {...seo} />
        <Navbar
          transparent={editorial}
          transparentOn={editorial ? 'light' : undefined}
          brand={navbarBrand}
          customDropdowns={dropdowns}
          customNavLinks={simpleNavLinks}
          ctaButtons={ctaButtons}
          hideAuth={onFairCoinHost}
          hideBanner={onFairCoinHost}
          hideLocalePicker={onFairCoinHost}
        />
        <main className="flex-1">{children}</main>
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
