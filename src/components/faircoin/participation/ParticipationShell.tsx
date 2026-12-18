import type { ReactNode } from 'react';
import Navbar from '../../layout/Navbar';
import Footer from '../../layout/Footer';
import SEO from '../../SEO';
import { isFairCoinHost } from '../../../lib/host';
import { fc } from '../../../lib/faircoin-links';
import { useTranslation } from '../../../lib/i18n';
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

export default function ParticipationShell({
  page,
  children,
  darkHeader = false,
}: {
  page: 'participate' | 'pilot';
  children: ReactNode;
  darkHeader?: boolean;
}) {
  const { t } = useTranslation();
  const onFairCoinHost = isFairCoinHost();
  const brand = useFairCoinNavbarBrand();
  const dropdowns = useFairCoinDropdowns();
  const links = useFairCoinSimpleNavLinks();
  const buttons = useFairCoinNavCtaButtons();
  const footerBrand = useFairCoinFooterBrand();
  const columns = useFairCoinFooterColumns();
  const legalLinks = useFairCoinFooterLegalLinks();
  const copyright = useFairCoinFooterCopyright();
  const rootClass =
    'faircoin-editorial flex min-h-screen max-w-screen flex-col overflow-x-clip bg-card text-foreground [&_footer_[role=separator]]:!hidden';

  return (
    <div className={rootClass}>
      <SEO
        title={t(`faircoinParticipation.${page}Title`)}
        description={t(`faircoinParticipation.${page}Description`)}
        canonicalPath={fc(`/${page}/`)}
      />
      <Navbar
        transparent
        transparentOnScroll={page === 'pilot'}
        transparentOn={darkHeader ? 'dark' : 'light'}
        brand={brand}
        customDropdowns={dropdowns}
        customNavLinks={links}
        ctaButtons={buttons}
        hideAuth={onFairCoinHost}
        hideBanner={onFairCoinHost}
        hideLocalePicker={onFairCoinHost}
      />
      <main className="w-full flex-1">{children}</main>
      <Footer
        hideTopDivider
        brand={footerBrand}
        columns={columns}
        socialLinks={onFairCoinHost ? [] : undefined}
        legalLinks={legalLinks}
        copyright={copyright}
      />
    </div>
  );
}
