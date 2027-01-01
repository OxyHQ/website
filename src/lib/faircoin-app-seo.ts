import type { FAIRCOIN_APP_DOCUMENT_PAGES } from './faircoin-routes';

/**
 * Title and description of the FairCoin app pages that are written in English
 * only (`hasFaircoinTranslation` has no entry for them), so there is no
 * translation to keep in step: `/es/buy/` and `/ca/buy/` redirect to `/buy/`.
 *
 * The page components and the prerender both read this table, so the document a
 * crawler is served and the tags the app writes afterwards cannot differ. Titles
 * carry no brand suffix; `<SEO>` adds ` | FairCoin` on fairco.in, and the edge
 * rewrites the build's ` | Oxy` the same way.
 *
 * Each page states only what it does. The buy page lists the one way to get
 * FAIR that works today (USDC on Base); ETH, BTC and card payments are shown in
 * the flow as "soon" and are not offered here.
 */
export const FAIRCOIN_APP_SEO = {
  buy: {
    title: 'Get FairCoin (Fair Coin)',
    description:
      'Get FairCoin (FAIR) by paying with USDC on Base. The official bridge delivers native FAIR to the FairCoin address you choose. No other payment method is available yet.',
    canonicalPath: '/faircoin/buy',
  },
  bridge: {
    title: 'FairCoin Bridge: FAIR and WFAIR',
    description:
      'See how the custodial bridge moves FAIR between FairCoin and Base. Check the latest reserve snapshot, the WFAIR contract and the bridge API.',
    canonicalPath: '/faircoin/bridge',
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
