import { useMemo } from 'react';
import { useFairCoinCopy, useFairCoinHref } from '../components/faircoin/copy';
import { useTranslation } from './i18n';
import Button from '../components/ui/Button';
import { fc } from './faircoin-links';
import { isFairCoinHost } from './host';
import type { NavbarBrand } from '../components/layout/Navbar';
import type { NavDropdown, NavItem } from '../data/content';
import type { FooterBrand, FooterColumnConfig } from '../components/layout/Footer';

/**
 * FairCoin chrome configuration — the brand identity, primary navigation, and
 * footer content used whenever the reusable `Navbar` / `Footer` components
 * render on a FairCoin surface.
 *
 * Each hook returns the FairCoin variant when the document is served from a
 * FairCoin host (fairco.in / www.fairco.in), and `undefined` otherwise. The
 * `Navbar` and `Footer` components fall back to their Oxy defaults when given
 * `undefined`, so on `oxy.so/faircoin*` pages the chrome stays Oxy and only
 * the page body shows FairCoin content — the page reads as an Oxy subpage.
 *
 * Hooks return CMS-shaped data (`NavDropdown[]`, `NavItem[]`, …). The Navbar
 * renders FairCoin through the SAME dropdown pipeline (`DropdownContent`,
 * `NavDropdownItem`, measurement + animation) used for Oxy — so when the
 * FairCoin nav eventually moves into the CMS the only change is swapping the
 * hook bodies for a `useQuery` against `/api/faircoin/navigation`.
 */

const FAIRCOIN_LOGO_URL = 'https://fairco.in/logo.jpg';
const FAIRCOIN_NAME = 'FairCoin';
const BRIDGE_SOURCE_URL = 'https://github.com/FairCoinOfficial/faircoin-bridge';
const TELEGRAM_URL = 'https://t.me/FairCoinOfficial';

/* ───────────────────────── Brand / footer hooks ───────────────────────── */

export function useFairCoinNavbarBrand(): NavbarBrand | undefined {
  const onFairCoinHost = isFairCoinHost();
  const { chrome } = useFairCoinCopy();
  return useMemo(
    () =>
      onFairCoinHost
        ? {
            homeHref: fc('/'),
            ariaLabel: chrome.homeLabel,
            logo: (
              <img
                src="/images/faircoin/header-logo.jpg"
                alt=""
                width={28}
                height={28}
                className="h-7 w-7 rounded-full"
                draggable={false}
              />
            ),
          }
        : undefined,
    [onFairCoinHost, chrome],
  );
}

export function useFairCoinFooterBrand(): FooterBrand | undefined {
  const onFairCoinHost = isFairCoinHost();
  const { chrome } = useFairCoinCopy();
  return useMemo(
    () =>
      onFairCoinHost
        ? {
            homeHref: fc('/'),
            ariaLabel: chrome.homeLabel,
            logo: (
              <span className="flex items-center gap-2">
                <img
                  src={FAIRCOIN_LOGO_URL}
                  alt=""
                  width={36}
                  height={36}
                  className="h-9 w-9 rounded-full"
                  draggable={false}
                />
                <span className="text-lg font-semibold text-foreground">{FAIRCOIN_NAME}</span>
              </span>
            ),
            description: chrome.brandDescription,
          }
        : undefined,
    [onFairCoinHost, chrome],
  );
}

/**
 * FairCoin dropdown panels (Get FAIR / Network / Developers / Community),
 * shaped like CMS `NavDropdown`s so they render through the SAME Navbar
 * pipeline as the Oxy CMS dropdowns — `DropdownContent` + `NavDropdownItem`
 * with icon, title, description, multi-column auto-layout, sidePanel.
 *
 * Icons reference string keys resolved by `iconMap` in `NavDropdownItem.tsx`.
 * Keys listed there are shared with Oxy icons (`ai`, `apps`, …) plus FairCoin
 * glyphs (`wallet`, `bridge`, `coins`, `network`, `explorer`, `contract`,
 * `pool`, `swap`, `chart`, `github`, `package`, `chat`, `send`, `twitter`).
 */
export function useFairCoinDropdowns(): readonly NavDropdown[] | undefined {
  const onFairCoinHost = isFairCoinHost();
  const { t } = useTranslation();
  const { chrome } = useFairCoinCopy();
  const href = useFairCoinHref();
  return useMemo(() => {
    if (!onFairCoinHost) return undefined;

    const getFair: NavDropdown = {
      label: chrome.getFair,
      sections: [
        {
          heading: chrome.getFair,
          items: [
            {
              title: chrome.items.buyUsdc.title,
              description: chrome.items.buyUsdc.body,
              href: href('/buy'),
              icon: 'coins',
            },
            {
              title: chrome.items.redeem.title,
              description: chrome.items.redeem.body,
              href: href('/unwrap'),
              icon: 'swap',
            },
            {
              title: chrome.items.wallet.title,
              description: chrome.items.wallet.body,
              href: href('/wallet'),
              icon: 'wallet',
            },
            {
              title: chrome.items.masternode.title,
              description: chrome.items.masternode.body,
              href: 'https://github.com/FairCoinOfficial/FairCoin#masternodes',
              icon: 'masternode',
            },
          ],
        },
      ],
    };

    const network: NavDropdown = {
      label: chrome.network,
      sections: [
        {
          heading: chrome.explore,
          items: [
            {
              title: chrome.items.blockExplorer.title,
              description: chrome.items.blockExplorer.body,
              href: 'https://explorer.fairco.in',
              icon: 'explorer',
            },
            {
              title: chrome.items.liveStats.title,
              description: chrome.items.liveStats.body,
              href: 'https://explorer.fairco.in/stats',
              icon: 'chart',
            },
            {
              title: chrome.items.masternodes.title,
              description: chrome.items.masternodes.body,
              href: 'https://explorer.fairco.in/masternodes',
              icon: 'network',
            },
            {
              title: chrome.items.contract.title,
              description: chrome.items.contract.body,
              href: 'https://basescan.org/address/0xF2853CedDF47A05Fee0B4b24DFf2925d59737fb3',
              icon: 'contract',
            },
          ],
        },
        {
          heading: chrome.run,
          items: [
            {
              title: chrome.items.fairwallet.title,
              description: chrome.items.fairwallet.body,
              href: href('/wallet'),
              icon: 'wallet',
            },
            {
              title: chrome.items.fairnode.title,
              description: chrome.items.fairnode.body,
              href: 'https://github.com/FairCoinOfficial/FAIRNode/releases',
              icon: 'masternode',
            },
            {
              title: chrome.items.core.title,
              description: chrome.items.core.body,
              href: 'https://github.com/FairCoinOfficial/FairCoin',
              icon: 'developers',
            },
            {
              title: chrome.items.pool.title,
              description: chrome.items.pool.body,
              href: 'https://app.uniswap.org/explore/tokens/base/0xf2853ceddf47a05fee0b4b24dff2925d59737fb3',
              icon: 'pool',
            },
          ],
        },
      ],
    };

    const developers: NavDropdown = {
      label: chrome.developers,
      sections: [
        {
          heading: chrome.developers,
          items: [
            {
              title: chrome.items.github.title,
              description: chrome.items.github.body,
              href: 'https://github.com/FairCoinOfficial',
              icon: 'github',
            },
            {
              title: chrome.items.bridgeApi.title,
              description: chrome.items.bridgeApi.body,
              href: href('/bridge'),
              icon: 'bridge',
            },
            {
              title: chrome.items.bridgeSource.title,
              description: chrome.items.bridgeSource.body,
              href: BRIDGE_SOURCE_URL,
              icon: 'developers',
            },
            {
              title: chrome.items.tokenList.title,
              description: chrome.items.tokenList.body,
              href: 'https://fairco.in/tokenlist.json',
              icon: 'package',
            },
            {
              title: chrome.items.coreSource.title,
              description: chrome.items.coreSource.body,
              href: 'https://github.com/FairCoinOfficial/FairCoin',
              icon: 'masternode',
            },
          ],
        },
      ],
    };

    const community: NavDropdown = {
      label: chrome.community,
      sections: [
        {
          heading: chrome.community,
          items: [
            {
              title: t('faircoinParticipation.propose'),
              description: t('faircoinParticipation.state'),
              href: href('/participate/'),
              icon: 'chat',
            },
            {
              title: t('faircoinParticipation.how'),
              description: t('faircoinParticipation.pilotDescription'),
              href: href('/pilot/'),
              icon: 'network',
            },
            {
              title: chrome.items.reddit.title,
              description: chrome.items.reddit.body,
              href: 'https://reddit.com/r/FairCoinOfficial',
              icon: 'chat',
            },
            {
              title: chrome.items.telegram.title,
              description: chrome.items.telegram.body,
              href: TELEGRAM_URL,
              icon: 'send',
            },
            {
              title: chrome.items.twitter.title,
              description: chrome.items.twitter.body,
              href: 'https://twitter.com/FairCoin_',
              icon: 'twitter',
            },
          ],
        },
      ],
    };

    return [getFair, network, developers, community];
  }, [onFairCoinHost, t, chrome, href]);
}

/**
 * Flat top-level nav links (rendered right of the dropdown triggers).
 * FairCoin surfaces a direct `Buy` link as the primary CTA; everything else
 * lives under dropdowns so the rail stays uncluttered.
 */
export function useFairCoinSimpleNavLinks(): readonly NavItem[] | undefined {
  const onFairCoinHost = isFairCoinHost();
  const { chrome } = useFairCoinCopy();
  const href = useFairCoinHref();
  const buyHref = href('/buy');
  return useMemo(
    () => (onFairCoinHost ? [{ label: chrome.buy, href: buyHref }] : undefined),
    [onFairCoinHost, chrome, buyHref],
  );
}

export function useFairCoinNavCtaButtons(): React.ReactNode {
  const onFairCoinHost = isFairCoinHost();
  const { chrome } = useFairCoinCopy();
  const href = useFairCoinHref();
  const buyHref = href('/buy');
  const walletHref = href('/wallet');
  return useMemo(
    () =>
      onFairCoinHost ? (
        <>
          <Button variant="outline" href={walletHref}>
            {chrome.getWallet}
          </Button>
          <Button variant="primary" href={buyHref}>
            {chrome.buyFairCoin}
          </Button>
        </>
      ) : undefined,
    [onFairCoinHost, chrome, buyHref, walletHref],
  );
}

export function useFairCoinFooterColumns(): readonly FooterColumnConfig[] | undefined {
  const onFairCoinHost = isFairCoinHost();
  const { t } = useTranslation();
  const { chrome } = useFairCoinCopy();
  const href = useFairCoinHref();
  return useMemo(
    () =>
      onFairCoinHost
        ? [
            {
              title: 'FairCoin',
              links: [
                { label: chrome.about, href: 'https://fairco.in/about', isExternal: true },
                { label: chrome.explorer, href: 'https://explorer.fairco.in', isExternal: true },
                {
                  label: chrome.source,
                  href: 'https://github.com/FairCoinOfficial/FairCoin',
                  isExternal: true,
                },
              ],
            },
            {
              title: chrome.getFair,
              links: [
                { label: chrome.buyFairCoin, href: href('/buy') },
                { label: 'FAIRWallet', href: href('/wallet') },
                {
                  label: 'FAIRNode',
                  href: 'https://github.com/FairCoinOfficial/FAIRNode/releases',
                  isExternal: true,
                },
                {
                  label: chrome.runMasternode,
                  href: 'https://github.com/FairCoinOfficial/FairCoin#masternodes',
                  isExternal: true,
                },
              ],
            },
            {
              title: chrome.advanced,
              links: [
                { label: chrome.bridge, href: href('/bridge') },
                { label: chrome.bridgeSource, href: BRIDGE_SOURCE_URL, isExternal: true },
                { label: chrome.tokenList, href: '/tokenlist.json', isExternal: true },
              ],
            },
            {
              title: chrome.community,
              links: [
                {
                  label: t('faircoinParticipation.propose'),
                  href: href('/participate/'),
                },
                {
                  label: t('faircoinParticipation.how'),
                  href: href('/pilot/'),
                },
                {
                  label: 'Reddit',
                  href: 'https://reddit.com/r/FairCoinOfficial',
                  isExternal: true,
                },
                { label: 'Telegram', href: TELEGRAM_URL, isExternal: true },
                { label: 'Twitter', href: 'https://twitter.com/FairCoin_', isExternal: true },
                { label: 'GitHub', href: 'https://github.com/FairCoinOfficial', isExternal: true },
              ],
            },
          ]
        : undefined,
    [onFairCoinHost, t, chrome, href],
  );
}

export function useFairCoinFooterLegalLinks() {
  const onFairCoinHost = isFairCoinHost();
  return useMemo(
    () =>
      onFairCoinHost
        ? [
            {
              label: 'fairco.in',
              href: 'https://fairco.in',
              isExternal: true as const,
            },
          ]
        : undefined,
    [onFairCoinHost],
  );
}

export function useFairCoinFooterCopyright(): string | undefined {
  const { chrome } = useFairCoinCopy();
  return isFairCoinHost() ? chrome.copyright : undefined;
}
