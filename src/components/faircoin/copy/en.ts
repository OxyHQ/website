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
    bridgeTitle: 'FairCoin Bridge: FAIR and WFAIR',
    bridgeDescription:
      'See how the custodial bridge moves FAIR between FairCoin and Base. Check the latest reserve snapshot, the WFAIR contract and the bridge API.',
    depositTitle: 'Deposit FAIR and receive WFAIR',
    depositDescription:
      'Request a FairCoin deposit address on the bridge. Enter the Base address that receives WFAIR, send FAIR to the address you are given and follow the deposit until WFAIR is minted.',
  },
  motion: {
    play: 'Play animations',
    pause: 'Pause animations',
    scenes: {
      send: 'send animation',
      pockets: 'pockets animation',
      review: 'review animation',
      unlock: 'unlock animation',
      bridge: 'bridge animation',
    },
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
      title: 'Receive FAIR.',
      body: 'Show your QR code in FAIRWallet. A friend can scan it and send FAIR straight to your wallet.',
      cta: 'Get FairCoin',
    },
    meaning: {
      title: 'Pay a maker.',
      body: 'Find a local seller on the map in FAIRWallet. Agree on a price, scan their code and check the amount before you send.',
    },
    pockets: {
      title: 'A pocket for each plan',
      body: 'Set aside FAIR for your next trip in a separate pocket. Switch back to your main pocket to pay for groceries.',
    },
    send: {
      title: 'Before you send',
      body: 'Choose a contact or scan a FairCoin address. Check the recipient, the amount in FAIR and the network fee before confirming.',
    },
    security: {
      title: 'Protect your wallet',
      body: 'A PIN locks the app on your device. Your recovery phrase restores your wallet on a new one. Keep it private.',
    },
    pilot: {
      title: 'What could you offer?',
      body: 'What your project offers could be just what another needs. The pilot will pair independent projects to try small exchanges in FAIR.',
    },
    community: {
      title: 'Built in the open.',
      body: 'The community writes and maintains the software behind FairCoin. Explore the code, report a bug or contribute a fix.',
      cta: 'FairCoin on GitHub',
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
    tagline: 'Send and receive FairCoin with your own keys.',
    quickTitle: 'Your wallet, on your device.',
    keys: 'Your keys stay on this device. Keep your recovery phrase somewhere only you can access.',
    note: 'Use FAIRWallet in your browser today. Apps for Android, macOS, Windows and Linux are not published yet, and the source is public on GitHub. Network fees apply. The app screens and balances shown here are examples.',
    features: {
      send: {
        title: 'Send directly',
        body: 'Send FairCoin directly to another wallet. Review the details, then send.',
      },
      activity: {
        title: 'See your activity',
        body: 'Keep track of exactly how much FairCoin you have sent and received, all in one place.',
      },
      receive: {
        title: 'Receive by QR code',
        body: 'Share your wallet address or QR code to receive FairCoin from friends and family.',
      },
      pockets: {
        title: 'Organize with pockets',
        body: 'Keep your everyday money and future plans in their own pockets, inside your wallet.',
      },
      lock: {
        title: 'Lock your wallet',
        body: 'Protect your wallet with a PIN and enable biometric unlock on supported devices.',
      },
    },
    securityTitle: 'Protect your wallet',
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
        'Where can I use FAIRWallet?',
        'Open the web wallet at wallet.fairco.in with the button on this page. Apps for Android, macOS, Windows and Linux have no published release yet, so there is nothing to download from GitHub or an app store today. The source code is public if you want to build it yourself.',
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
    getWallet: 'Open FAIRWallet',
    download: 'Open FAIRWallet',
  },
  bridge: {
    heroTitle: 'FairCoin Bridge',
    heroBody: 'Move FAIR between FairCoin and Base, one for one.',
    howCta: 'See how it works',
    depositTitle: 'From FAIR to WFAIR',
    depositBody:
      'For every FAIR you deposit, the bridge holds one FAIR and issues one WFAIR on Base.',
    wayBackCta: 'See the way back',
    backTitle: 'Back to FairCoin',
    backBody: 'Burn WFAIR on Base. Once confirmed, the bridge sends FAIR to your FairCoin address.',
    unwrapCta: 'Unwrap WFAIR',
    reservesTitle: 'Bridge reserves',
    reservesBody:
      'The operator holds FAIR in custody. Compare the balance it reports with the supply of WFAIR on Base at the same point in time.',
    snapshotData: 'Snapshot data',
    explorer: 'Explorer',
    custody: 'FAIR in custody',
    supply: 'WFAIR on Base',
    snapshotFrom: 'Snapshot from',
    staleNotice:
      'Out of date: the latest update failed, so these are the last figures we received.',
    pegAlert: 'The operator flagged a problem with backing at the time of this snapshot.',
    checking: 'Checking the last snapshot…',
    unavailable:
      'Reserve figures are unavailable right now. We keep checking and will show them as soon as the bridge answers.',
    retry: 'Try again',
    retrying: 'Checking…',
    contractTitle: 'WFAIR on Base',
    contractBody:
      'Check the token address before using WFAIR. The bridge is custodial and experimental. It has not been independently audited.',
    contractAddress: 'Contract address',
    copyContract: 'Copy WFAIR contract address',
    baseScan: 'BaseScan',
    tokenList: 'Token list',
    uniswap: 'Trade on Uniswap',
    apiTitle: 'Bridge API',
    apiBody:
      'Choose a request to see the cURL example. Replace the addresses and IDs before you run it.',
    sourceCode: 'Source code',
    depositApi: 'Deposit API',
    copied: 'Copied',
    copyCurl: 'Copy cURL command for',
    openResponse: 'Open response',
    openDepositPage: 'Open the deposit page',
    endpoints: {
      health: {
        title: 'Check service status',
        description: 'Check whether the bridge service is responding.',
      },
      reserves: {
        title: 'Read the reserve snapshot',
        description:
          'Read the last recorded supply, custody balance and timestamp. The service returns 503 before the first snapshot.',
      },
      deposit: {
        title: 'Request a deposit address',
        description:
          'Request a deposit address for a Base recipient. Use the returned ID to follow the deposit.',
      },
      depositStatus: {
        title: 'Track a deposit',
        description: 'Look up a deposit by its intent ID.',
      },
      withdrawalStatus: {
        title: 'Track a withdrawal',
        description:
          'Track the FairCoin payout using the transaction hash of a WFAIR burn on Base.',
      },
      buyQuote: {
        title: 'Create a purchase order',
        description:
          'Create a purchase order and get payment instructions for the requested amount of FAIR.',
      },
      buyStatus: {
        title: 'Look up a purchase',
        description: 'Check the progress of a purchase using its order ID.',
      },
    },
    moreTitle: 'More from FairCoin',
    exploreFairCoin: 'Explore FairCoin',
    getWallet: 'Get FAIRWallet',
    buyFairCoin: 'Buy FairCoin',
  },
  deposit: {
    eyebrow: 'FAIR to WFAIR',
    title: 'Deposit FAIR, receive WFAIR',
    subtitle:
      'Enter the Base address that receives WFAIR. The bridge gives you a FairCoin address to send FAIR to.',
    progress: 'Progress',
    stepAddress: 'Base address',
    stepDeposit: 'Deposit',
    baseLabel: 'Base address that receives WFAIR',
    basePlaceholder: '0x…',
    baseHelp: 'WFAIR is minted to this address on Base. Use an address you control.',
    errorEmpty: 'Enter a Base address.',
    errorInvalid: 'That is not a valid Base address. It starts with 0x and has 42 characters.',
    submit: 'Get deposit address',
    submitting: 'Requesting the address…',
    errorNetwork: 'Could not reach the bridge. Check your connection and try again.',
    errorRateLimited: 'Too many requests. Wait a minute and try again.',
    errorRejected: 'The bridge did not accept that Base address.',
    errorGeneric: 'The bridge could not create a deposit address. Try again in a moment.',
    depositTitle: 'Send FAIR to this address',
    depositAddress: 'FairCoin deposit address',
    copyAddress: 'Copy the deposit address',
    scan: 'Or scan the QR code',
    minimum: 'Minimum deposit: 10 FAIR. A deposit below 10 FAIR is not minted as WFAIR.',
    onlyFair: 'Send only FAIR, on the FairCoin network.',
    mintsTo: 'WFAIR is minted to',
    statusTitle: 'Deposit status',
    awaiting: 'Waiting for your deposit',
    awaitingHint: 'Send FAIR to the address above. This page updates by itself.',
    detected: 'Deposit detected',
    detectedHint: 'Waiting for confirmations on FairCoin.',
    confirmations: 'Confirmations on FairCoin: {count}',
    confirmed: 'Deposit confirmed',
    confirmedHint: 'The bridge is preparing to mint WFAIR.',
    minting: 'Minting WFAIR on Base',
    mintingHint: 'The bridge is minting WFAIR to your Base address.',
    minted: 'WFAIR minted',
    mintedHint: 'WFAIR has been minted to your Base address.',
    failed: 'Not minted',
    failedHint: 'This deposit was not minted as WFAIR.',
    received: 'Received',
    mintTransaction: 'Mint transaction on BaseScan',
    depositId: 'Deposit ID',
    saveLink: 'Save the link to this page to follow the deposit later.',
    reconnecting: 'Reconnecting to the bridge…',
    loading: 'Loading the deposit…',
    notFound: 'The bridge has no deposit with that ID.',
    startOver: 'Start a new deposit',
    back: '← Back to the bridge',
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
      wallet: { title: 'Get a wallet', body: 'Send and receive FAIR with FAIRWallet.' },
      masternode: { title: 'Run a masternode', body: 'Stake 5,000 FAIR and earn block rewards.' },
      blockExplorer: { title: 'Block explorer', body: 'Browse blocks, transactions, addresses.' },
      liveStats: { title: 'Live stats', body: 'Hashrate, supply, mempool, peers.' },
      masternodes: { title: 'Masternodes', body: 'Active masternode list and rewards.' },
      contract: { title: 'WFAIR contract', body: 'Verified on Base mainnet.' },
      fairwallet: { title: 'FAIRWallet', body: 'A wallet that keeps your keys on your device.' },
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
