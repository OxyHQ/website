/**
 * The copy of fairco.in's pages. `es.ts` and `ca.ts` carry the same shape;
 * the languages listed here are `src/lib/faircoin-locales.ts`.
 */
const en = {
  /** BCP-47 tag for numbers and dates. */
  formatLocale: 'en-US',
  seo: {
    landingTitle: 'FairCoin (Fair Coin) — Ethical, Community-Run Digital Currency',
    landingDescription:
      'FairCoin (Fair Coin) is an ethical, community-run digital currency for everyday exchange and local economies. Explore the network and manage coins with FAIRWallet.',
    walletTitle: 'FAIRWallet, your FairCoin wallet',
    walletDescription:
      'FAIRWallet is the official non-custodial wallet for FairCoin. Send, receive and manage FairCoin with your own keys on Android, macOS, Windows and Linux.',
  },
  motion: {
    play: 'Play animations',
    pause: 'Pause animations',
    playTransfer: 'Play transfer animation',
    pauseTransfer: 'Pause transfer animation',
  },
  intro: {
    label: 'Welcome to FairCoin',
    skip: 'Skip intro →',
    left: ['A shared', 'FairCoin'],
    right: ['currency', 'for daily life'],
  },
  landing: {
    heroTitle: ['Pay with ', 'FairCoin.'],
    heroBody:
      'FairCoin is a community-run currency. Send FAIR to a friend, pay a local maker or contribute to a shared project.',
    getStarted: 'Get FAIRWallet',
    wallet: {
      title: 'A wallet you control',
      body: 'FAIRWallet keeps your keys on your device. Check your balance, receive FAIR and see where each payment went.',
      cta: 'Meet FAIRWallet',
    },
    values: {
      title: 'Your first FAIR',
      body: 'Open Receive in FAIRWallet to show your QR code. Someone who already holds FAIR can scan it to pay you.',
      cta: 'Get FairCoin',
    },
    everyday: {
      title: 'Everyday payments',
      body: 'From sharing a bill to paying at a market stall.',
      cta: 'Explore FAIRWallet',
      send: 'Send FAIR to a friend',
      keys: 'Keep your keys on your device',
      purchases: 'Buy FAIR for your next purchase',
      receive: 'Receive a payment',
      received: 'FairCoin received',
      example: 'Example',
    },
    meaning: {
      title: 'At the market',
      body: 'Look for places that accept FairCoin on the map in the mobile app. Ask the seller how much to pay in FAIR before you scan their QR code.',
      cta: 'Explore FAIRWallet',
    },
    pockets: {
      title: 'A pocket for each plan',
      body: 'Set aside FAIR for your next trip in a separate pocket. Switch back to your main pocket to pay for groceries.',
      cta: 'Explore FAIRWallet',
    },
    send: {
      title: 'Before you send',
      body: 'Choose a contact or scan a FairCoin address. Check the recipient, the amount in FAIR and the network fee before confirming.',
      cta: 'See how payments work',
    },
    security: {
      title: 'Protect your wallet',
      body: 'A PIN locks the app on your device. Your recovery phrase restores your wallet on a new one. Keep it private.',
      cta: 'Explore FAIRWallet',
    },
    community: {
      title: 'Made by a community',
      body: 'Behind each payment is software that people build together. Read the FairCoin code, report a problem or contribute a fix.',
      cta: 'FairCoin on GitHub',
      imageAlt: 'An illustrative scene of an artisan in a ceramics studio',
    },
    numbersTitle: 'FairCoin in numbers',
  },
  closingTitle: ['FairCoin makes', 'money meaningful.'],
  stats: {
    price: 'WFAIR price · USD',
    unavailable: 'Unavailable',
    lastQuote: 'Last available quote',
    marketPrice: 'Market on Base',
    circulation: 'FAIR in circulation',
    lastSnapshot: 'Last available snapshot',
    nativeSupply: 'Native FairCoin supply',
    latestBlock: 'Latest block',
    mainnet: 'FairCoin mainnet',
    cta: 'Get started',
    source: 'Market price from WFAIR on Base.',
    lastQuoteAt: 'Last quote',
    quoteUpdated: 'Quote updated',
  },
  walletPage: {
    title: ['Send FairCoin with', 'FAIRWallet'],
    heroAlt: 'FAIRWallet on a titanium phone with a green motion trail',
    note: 'FAIRWallet is a self-custody wallet for FairCoin. Network fees apply to on-chain payments. App screens and balances shown are illustrative. Download the latest release for Android, macOS, Windows or Linux.',
    quickTitle: 'Send and receive FairCoin with family and friends',
    quick: {
      send: 'Enter a FairCoin address to send directly to another wallet',
      receive: 'Share your QR code to receive from friends and family',
      review: 'Review the amount, address and network fee before you send',
      keys: 'Keep your coins in your own wallet, with your own keys',
    },
    features: {
      send: {
        title: 'DIRECT PAYMENTS',
        body: 'Send FairCoin directly to another wallet. Review the details, then send.',
      },
      activity: {
        title: 'ACTIVITY TRACKING',
        body: 'Keep track of exactly how much FairCoin you have sent and received, all in one place.',
      },
      receive: {
        title: 'RECEIVE WITH FAIRWALLET',
        body: 'Share your wallet address or QR code to receive FairCoin from friends and family.',
      },
      pockets: {
        title: 'POCKETS',
        body: 'Keep your everyday money and future plans in their own pockets, inside your wallet.',
      },
      lock: {
        title: 'SECURITY LOCK',
        body: 'Protect your wallet with a PIN and enable biometric unlock on supported devices.',
      },
    },
    explorePockets: 'Explore pockets',
    securityTitle: ['FAIRWallet is', 'built for', 'security'],
    learnSecurity: 'Learn about security',
    review: 'Review every payment',
    recovery: 'Your keys stay with you',
    unlock: 'PIN and biometric unlock',
    faqTitle: 'Common questions',
    faq: [
      [
        'How do I send FairCoin with FAIRWallet?',
        'Open your wallet and choose Send. Enter the recipient’s FairCoin address or scan their QR code, choose the amount, then review the address and network fee before confirming.',
      ],
      [
        'How much FairCoin can I send?',
        'You can send up to your available, spendable balance, leaving enough to cover the network fee. Pending transactions and funds committed to staking may affect the amount available to send.',
      ],
      [
        'Do I need a balance before I can send FairCoin?',
        'Yes. Your wallet needs enough native FAIR to cover both the amount you want to send and the network fee. You can receive FAIR at your wallet address first.',
      ],
      [
        'Is there a fee to send FairCoin?',
        'A network fee applies to on-chain transactions. Review the fee shown by FAIRWallet before confirming your payment.',
      ],
      [
        'Where can I download FAIRWallet?',
        'Get the latest release using the download button on this page. Android, macOS, Windows and Linux packages are available on GitHub. Check the release notes for the supported version and architecture.',
      ],
      [
        'Can I send FairCoin to someone who doesn’t use FAIRWallet?',
        'Yes, if they have a compatible native FairCoin wallet. Ask for their FairCoin mainnet address. Wrapped FAIR on Base uses a different network and must not be sent directly to a native FairCoin address.',
      ],
      [
        'How does FAIRWallet protect my wallet?',
        'FAIRWallet is a self-custody wallet: you control your keys. Use a strong PIN, enable biometrics where supported, and keep your recovery phrase private and safely backed up offline. Anyone with that phrase can access your coins.',
      ],
    ],
    exploreTitle: 'Explore more',
    explore: {
      home: { label: 'Ethical money for everyday life', cta: 'Explore FairCoin' },
      buy: { label: 'Get FairCoin for your next payment', cta: 'Get FairCoin' },
      bridge: { label: 'Move between FairCoin and Base', cta: 'Explore the bridge' },
    },
    getWallet: 'Get FAIRWallet',
    download: 'Download FAIRWallet',
  },
  chrome: {
    homeLabel: 'FairCoin homepage',
    brandDescription:
      'A community-run cryptocurrency. Decentralized, fair, free of speculation. Maintained by volunteers since 2014.',
    getFair: 'Get FAIR',
    network: 'Network',
    developers: 'Developers',
    community: 'Community',
    explore: 'Explore',
    run: 'Run',
    advanced: 'Advanced',
    buy: 'Buy',
    buyFairCoin: 'Buy FairCoin',
    getWallet: 'Get a wallet',
    runMasternode: 'Run a masternode',
    about: 'About',
    explorer: 'Explorer',
    source: 'Source',
    bridge: 'WFAIR bridge',
    bridgeSource: 'Bridge source',
    tokenList: 'Token list',
    copyright: 'fairco.in — community-maintained. WFAIR is experimental. No investment advice.',
    items: {
      buyUsdc: {
        title: 'Buy with USDC',
        body: 'Pay USDC on Base, receive FAIR on the FairCoin chain.',
      },
      redeem: { title: 'Redeem WFAIR', body: 'Burn WFAIR on Base for native FAIR.' },
      wallet: { title: 'Get a wallet', body: 'FAIRWallet — Android, iOS, desktop.' },
      masternode: { title: 'Run a masternode', body: 'Stake 5,000 FAIR and earn block rewards.' },
      blockExplorer: { title: 'Block explorer', body: 'Browse blocks, transactions, addresses.' },
      liveStats: { title: 'Live stats', body: 'Hashrate, supply, mempool, peers.' },
      masternodes: { title: 'Masternodes', body: 'Active masternode list and rewards.' },
      contract: { title: 'WFAIR contract', body: 'Verified on Base mainnet.' },
      fairwallet: { title: 'FAIRWallet', body: 'Self-custody wallet for every platform.' },
      fairnode: { title: 'FAIRNode', body: 'Desktop full node with one-click setup.' },
      core: { title: 'FairCoin Core', body: 'Reference daemon, build from source.' },
      pool: { title: 'Uniswap pool', body: 'WFAIR/USDC v3 pool on Base.' },
      github: { title: 'GitHub org', body: 'All FairCoin source — chain, wallets, bridge.' },
      bridgeApi: { title: 'WFAIR bridge', body: 'API reference and reserve dashboard.' },
      bridgeSource: { title: 'Bridge source', body: 'faircoin-bridge service + smart contracts.' },
      tokenList: { title: 'Token list', body: 'Standard token list — import WFAIR into wallets.' },
      coreSource: { title: 'FairCoin Core', body: 'Reference daemon source.' },
      reddit: { title: 'Reddit', body: 'r/FairCoinOfficial — discussions and AMAs.' },
      telegram: { title: 'Telegram', body: 'Day-to-day chat with maintainers.' },
      twitter: { title: 'Twitter', body: 'Announcements and short updates.' },
    },
  },
};

export type FairCoinCopy = typeof en;
export default en;
