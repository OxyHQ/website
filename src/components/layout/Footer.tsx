import { Link } from '../../lib/navigation';
import { DEFAULT_LOCALE, useTranslation } from '../../lib/i18n';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { Divider } from '@oxy.so/bloom/divider';
import { defaultFooterColumns, type FooterLink } from '../../data/content';
import { navText } from '../../data/navCopy';
import { LogoText } from '@oxy.so/services/ui/client';
import MentionIcon from '../social/MentionIcon';

/* ─── Shared small components ─── */

function NewBadge() {
  return <NewBadgeInner />;
}

function NewBadgeInner() {
  const { t } = useTranslation();
  return (
    <div className="ms-1.5 rounded-[10px] bg-primary px-1.5 py-1 font-normal text-label-sm text-primary-foreground leading-[7px] tracking-normal">
      {t('common.new')}
    </div>
  );
}

/* ─── SVG Social Icons ─── */

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      stroke="currentColor"
      fill="currentColor"
      strokeWidth="0"
      viewBox="0 0 448 512"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M100.28 448H7.4V148.9h92.88zM53.79 108.1C24.09 108.1 0 83.5 0 53.8a53.79 53.79 0 0 1 107.58 0c0 29.7-24.1 54.3-53.79 54.3zM447.9 448h-92.68V302.4c0-34.7-.7-79.2-48.29-79.2-48.29 0-55.69 37.7-55.69 76.7V448h-92.78V148.9h89.08v40.8h1.3c12.4-23.5 42.69-48.3 87.88-48.3 94 0 111.28 61.9 111.28 142.3V448z" />
    </svg>
  );
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      stroke="currentColor"
      fill="currentColor"
      strokeWidth="0"
      viewBox="0 0 512 512"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M389.2 48h70.6L305.6 224.2 487 464H345L233.7 318.6 106.5 464H35.8L200.7 275.5 26.8 48H172.4L272.9 180.9 389.2 48zM364.4 421.8h39.1L151.1 88h-42L364.4 421.8z" />
    </svg>
  );
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      stroke="currentColor"
      fill="currentColor"
      strokeWidth="0"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M12 0C5.373 0 0 5.373 0 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.356c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953h-1.514c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 22.954 24 17.99 24 12C24 5.373 18.627 0 12 0z" />
    </svg>
  );
}

/* ─── Data ─── */

interface SocialLink {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
}

// Brand social URLs are constant; labels are translated via `t()` at render time.
const SOCIAL_URLS = {
  linkedIn: 'https://www.linkedin.com/company/oxyhq/',
  x: 'https://x.com/oxyhqinc',
  facebook: 'https://facebook.com/OxyHQ',
  mention: 'https://mention.org/@oxy',
} as const;

interface LegalLink {
  label: string;
  /** Internal route (uses react-router Link) when this is set. */
  to?: string;
  /** External URL (uses an anchor tag) when this is set instead of `to`. */
  href?: string;
  isExternal?: boolean;
}

/* ─── Footer link (handles internal/external, badge, arrow) ─── */

const LINK_CLASS =
  'group -mx-1 flex min-h-9 w-fit items-center rounded-lg px-1 py-1.5 text-sm text-foreground/80 [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-ring transition-[background-color,color] duration-150 ease-out hover:bg-primary-subtle hover:text-primary-text focus-visible:text-primary-text active:text-primary-text active:duration-50';

function FooterLinkItem({ link }: { link: FooterLink }) {
  const { locale, t } = useTranslation();
  const prefix = link.localized && locale !== DEFAULT_LOCALE ? `/${locale}` : '';
  const content = (
    <>
      <span className="footer-hover-underline group-hover:duration-150">
        {navText(link.label, t)}
      </span>
      {link.isNewBadge && <NewBadge />}
      {link.isExternal && (
        <span
          aria-hidden="true"
          className="inline-flex ml-0.5 -rotate-45 text-muted-foreground transition-colors duration-200 ease-in-out-cubic group-hover:text-foreground group-hover:delay-50 group-focus:text-foreground group-focus:delay-50 group-active:text-foreground group-active:duration-50"
        >
          <RiArrowRightLine width={14} height={14} fill="currentColor" />
        </span>
      )}
    </>
  );

  if (link.href.startsWith('/') && !link.isExternal) {
    return (
      <Link to={`${prefix}${link.href}`} className={LINK_CLASS}>
        {content}
      </Link>
    );
  }

  return (
    <a
      href={link.href}
      {...(link.isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={LINK_CLASS}
    >
      {content}
    </a>
  );
}

/* ─── Main component ─── */

/** Brand block (logo + description + home link) for the footer. */
export interface FooterBrand {
  homeHref: string;
  ariaLabel: string;
  /** Logo / wordmark element. Sized by the caller. */
  logo: React.ReactNode;
  description: string;
}

/** A single footer column. Product pages can still provide their own variant. */
export interface FooterColumnConfig {
  title: string;
  titleKey?: string;
  links: readonly FooterLink[];
}

interface FooterProps {
  /** Override the brand block. Defaults to Oxy logo + description. */
  brand?: FooterBrand;
  /**
   * Override the column data for a product-specific footer variant. When
   * omitted, the public website footer uses the code-owned defaults.
   */
  columns?: readonly FooterColumnConfig[];
  socialLinks?: readonly SocialLink[];
  legalLinks?: readonly LegalLink[];
  copyright?: string;
  /** Lets a preceding page section own the single boundary rule. */
  hideTopDivider?: boolean;
}

export default function Footer({
  brand,
  columns,
  socialLinks,
  legalLinks,
  copyright,
  hideTopDivider = false,
}: FooterProps = {}) {
  const { t } = useTranslation();
  const footerColumns: readonly FooterColumnConfig[] = columns ?? defaultFooterColumns;
  const defaultSocial: readonly SocialLink[] = [
    { label: t('footer.socialLinkedIn'), icon: LinkedInIcon, href: SOCIAL_URLS.linkedIn },
    { label: t('footer.socialX'), icon: XIcon, href: SOCIAL_URLS.x },
    { label: 'Facebook', icon: FacebookIcon, href: SOCIAL_URLS.facebook },
    { label: t('footer.socialMention'), icon: MentionIcon, href: SOCIAL_URLS.mention },
  ];
  const defaultLegal: readonly LegalLink[] = [
    { label: t('footer.legal'), to: '/transparency/legal' },
    { label: t('footer.privacyPolicy'), to: '/transparency/legal/privacy' },
    { label: t('footer.healthPrivacy'), to: '/transparency/legal/health-privacy' },
    { label: t('footer.cookiePolicy'), to: '/transparency/legal/cookies' },
    { label: t('footer.accessibility'), to: '/transparency/legal/accessibility' },
    { label: t('footer.termsAndConditions'), to: '/transparency/legal/terms' },
    { label: t('footer.llms'), to: '/transparency/legal/llms' },
    { label: t('footer.reportContent'), to: '/transparency/legal/report-content' },
    // These are documents rather than SPA routes, so plain anchors are
    // intentional: the browser must request the XML instead of React Router
    // handling the click.
    { label: navText('Sitemap', t), href: '/sitemap.xml' },
    { label: 'RSS', href: '/newsroom.xml' },
    { label: t('footer.settings'), to: '/settings' },
  ];
  const social = socialLinks ?? defaultSocial;
  const legal = legalLinks ?? defaultLegal;
  const copyrightText = copyright ?? t('footer.copyright');
  const description = brand?.description ?? t('footer.description');
  const homeHref = brand?.homeHref ?? '/';
  const ariaLabel = brand?.ariaLabel ?? t('navbar.homepage');
  return (
    <footer className="relative flex w-full flex-col justify-between bg-[color-mix(in_srgb,var(--primary)_5%,var(--background))] text-foreground">
      {!hideTopDivider && <Divider color="var(--border)" />}

      <div className="container order-1">
        {/* Logo + Social row */}
        <div className="flex flex-wrap items-center justify-between gap-6 pt-14 pb-10 md:pt-20 md:pb-14">
          <div className="flex flex-col gap-3">
            <Link
              className="-m-1.5 inline-block w-fit rounded-lg p-1.5"
              aria-label={ariaLabel}
              to={homeHref}
              onClick={() => window.scrollTo({ top: 0 })}
            >
              {brand?.logo ?? (
                <LogoText
                  height={44}
                  color="var(--primary)"
                  letterColor="var(--logo-letter-color, var(--primary-foreground))"
                />
              )}
            </Link>
            <p className="max-w-md text-pretty text-base leading-relaxed text-muted-foreground">
              {description}
            </p>
          </div>
          {social.length > 0 && (
            <div className="flex items-center gap-1">
              {social.map(({ label, icon: Icon, href }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex size-11 shrink-0 items-center justify-center rounded-full text-foreground transition-colors duration-200 ease-in-out hover:bg-primary-subtle hover:text-primary-text hover:duration-150 active:text-primary-text active:duration-50"
                  aria-label={`${ariaLabel.replace(/ homepage$/i, '')} on ${label}`}
                >
                  <Icon className="size-[1.125rem]" />
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
      {/* Columns */}
      {footerColumns.length > 0 && (
        <div className="container order-2 flex-1">
          <div className="pb-12 pt-4 md:pb-16">
            <div className="grid grid-cols-2 gap-x-5 gap-y-10 wrap-anywhere md:grid-cols-4 md:gap-x-6 xl:grid-cols-7">
              {footerColumns.map((column) => (
                <div key={column.title} className="min-w-0">
                  <h2 className="mb-3 font-display text-lg font-medium tracking-tight text-foreground">
                    {column.titleKey ? t(column.titleKey) : column.title}
                  </h2>
                  <ul className="flex flex-col">
                    {column.links.map((link: FooterLink) => (
                      <li key={link.label}>
                        <FooterLinkItem link={link} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bottom bar */}
      <div className="order-3 w-full">
        <div className="container">
          {footerColumns.length > 0 && <Divider color="var(--border)" />}

          {/* Legal links */}
          {legal.length > 0 && (
            <div className="flex flex-wrap gap-x-5 gap-y-1 pt-6 pb-5 text-sm text-muted-foreground">
              {legal.map((item) => {
                if (item.to) {
                  return (
                    <Link
                      key={item.label}
                      className="inline-flex min-h-8 items-center hover:text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                      to={item.to}
                    >
                      {item.label}
                    </Link>
                  );
                }
                return (
                  <a
                    key={item.label}
                    href={item.href}
                    {...(item.isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    className="inline-flex min-h-8 items-center hover:text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {item.label}
                  </a>
                );
              })}
            </div>
          )}

          {/* Copyright */}
          <div className="pb-10 font-normal text-muted-foreground text-xs">
            <p>{copyrightText}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
