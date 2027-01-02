import { faircoinCopy } from '../components/faircoin/copy/dictionaries';
import type { FAIRCOIN_APP_DOCUMENT_PAGES } from './faircoin-routes';

/**
 * Title and description of the FairCoin app pages in English. `buy` and `unwrap`
 * are written in English only (`hasFaircoinTranslation` has no entry for them),
 * so there is no translation to keep in step: `/es/buy/` and `/ca/buy/`
 * redirect to `/buy/`. `bridge` and `bridge/deposit` are also written in
 * Spanish and Catalan; their English tags come from the copy, and the other
 * languages' from `scripts/localized-seo.ts`.
 *
 * The page components and the prerender both read this table, so the document a
 * crawler is served and the tags the app writes afterwards cannot differ. Titles
 * carry no brand suffix; `<SEO>` adds ` | FairCoin` on fairco.in, and the edge
 * rewrites the build's ` | Oxy` the same way.
 *
 * Each page states only what it does. The buy page covers buying and selling
 * FAIR with USDC or ETH from the reader's own wallet on Base; BTC and card
 * payments are not offered anywhere.
 */
export const FAIRCOIN_APP_SEO = {
  buy: {
    title: 'Get FairCoin (Fair Coin)',
    description:
      'Buy or sell FairCoin (FAIR) with USDC or ETH from your own wallet on Base. The swap runs on Uniswap and the official bridge delivers native FAIR to the FairCoin address you choose.',
    canonicalPath: '/faircoin/buy',
  },
  bridge: {
    title: faircoinCopy('en').seo.bridgeTitle,
    description: faircoinCopy('en').seo.bridgeDescription,
    canonicalPath: '/faircoin/bridge',
  },
  'bridge/deposit': {
    title: faircoinCopy('en').seo.depositTitle,
    description: faircoinCopy('en').seo.depositDescription,
    canonicalPath: '/faircoin/bridge/deposit',
  },
  unwrap: {
    title: 'Unwrap coins',
    description:
      'Burn WFAIR on Base and receive native FAIR on the FairCoin chain, one for one, through the official FairCoin bridge.',
    canonicalPath: '/faircoin/unwrap',
  },
} as const satisfies Record<
  Exclude<(typeof FAIRCOIN_APP_DOCUMENT_PAGES)[number], 'wallet'>,
  { title: string; description: string; canonicalPath: string }
>;
