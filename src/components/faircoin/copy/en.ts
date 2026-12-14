/**
 * The copy of fairco.in's pages. `es.ts` and `ca.ts` carry the same shape;
 * the languages listed here are `src/lib/faircoin-locales.ts`.
 */
const en = {
  /** BCP-47 tag for numbers and dates. */
  formatLocale: 'en-US',
  seo: {
    landingTitle: 'FairCoin — ethical, community-run currency',
    landingDescription:
      'An ethical currency for everyday exchange, local communities and shared projects. Explore FairCoin and manage your own coins with FAIRWallet.',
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
    left: ['The shape', 'FairCoin'],
    right: ['of money', 'For everyone'],
  },
  landing: {
    heroTitle: ['Money for', 'a fairer world.'],
    heroBody:
      'An ethical currency for everyday exchange. FairCoin connects people, local businesses and shared projects around a more cooperative economy.',
    getStarted: 'Get started',
    wallet: {
      title: 'Send, receive and do more with FAIRWallet',
      body: 'Keep your FairCoin close and your keys in your hands. Manage your balance, send to a friend and follow your activity in one place.',
      cta: 'Meet FAIRWallet',
    },
    values: {
      title: 'Your money, shaped around your values',
      items: [
        'Support the people and places around you',
        'Contribute to projects you believe in',
        'Exchange value directly with others',
        'Keep control of your own money',
      ],
      cta: 'Get FairCoin',
    },
    everyday: {
      title: 'Use money in a way that feels right.',
      body: 'For local exchange, shared projects and the people you care about.',
      cta: 'Explore FairCoin',
      send: 'Send FairCoin directly to the people around you',
      keys: 'Hold your own coins with your own keys',
      purchases: 'Bring your values into everyday purchases',
      receive: 'Receive payments in your own wallet',
      received: 'FairCoin received',
      receivedDetail: '12.50 FAIR · Just now',
    },
    meaning: {
      title: 'A little more meaning in every exchange',
      body: 'Care, cooperation and shared purpose. An ethical currency is a way to put those values into everyday practice, one exchange at a time.',
      cta: 'Explore FairCoin',
    },
    pockets: {
      title: 'Make room for what matters to you',
      body: 'Give your plans a place in FAIRWallet. Organize your coins into pockets for daily life, shared projects and the things you want to make happen.',
      cta: 'Explore your wallet',
    },
    send: {
      title: 'Sending money, from one person to another',
      items: [
        'Send native FAIR directly to a wallet',
        'Choose a contact or scan an address',
        'Review the amount and network fee',
        'Keep track of your payment activity',
      ],
      cta: 'Send FairCoin',
    },
    security: {
      title: 'Your keys. Your wallet. Your peace of mind.',
      body: 'Stay in control of your own coins. Protect access to FAIRWallet with a PIN, keep your recovery phrase safe and review every payment before sending.',
      cta: 'Explore FAIRWallet',
    },
    community: {
      title: 'A currency for people who care about each other',
      body: 'From a local maker to a shared community project, every exchange connects people. FairCoin starts with a simple idea: money should serve the world we want to live in.',
      cta: 'Meet the community',
      imageAlt: 'An illustrative scene of an artisan in a ceramics studio',
    },
  },
  closingTitle: ['FairCoin makes', 'money meaningful.'],
  stats: {
    price: 'FAIR price · USD',
    unavailable: 'Unavailable',
    lastQuote: 'Last available quote',
    marketPrice: 'WFAIR market price',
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
