import type { CSSProperties } from 'react';
import FairCoinSculpture from '../coin/FairCoinSculpture';
import { finish } from '../coin/coinDesign';
import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { RiFileCopyLine } from '@oxy.so/bloom/icons/RiFileCopyLine';
import { RiCheckLine } from '@oxy.so/bloom/icons/RiCheckLine';
import { RiAddLine } from '@oxy.so/bloom/icons/RiAddLine';
import { getBridgeBaseUrl } from '../../../api/faircoin-buy';
import { FAIRCOIN_EXPLORER_URL } from '../../../api/faircoin-explorer';
import { formatBridgeAmount, useBridgeReserves } from '../../../hooks/use-faircoin-bridge-stats';
import { useSceneAnchor } from '../../../hooks/useSceneAnchor';
import { useTranslation } from '../../../lib/i18n';
import { Link } from '../../../lib/navigation';
import { useCopyToClipboard } from '../../../lib/useCopyToClipboard';
import { WFAIR_ADDRESS, WFAIR_DECIMALS } from '../../../lib/wfair-contract';
import { useFairCoinHref } from '../copy';
import BridgeStory from './BridgeStory';
import './bridge.css';

const palette = {
  '--bridge-forest': finish.deep,
  '--bridge-spring': finish.rim,
} as CSSProperties;

const origin = getBridgeBaseUrl();
const source = 'https://github.com/FairCoinOfficial/faircoin-bridge';
const reserves = '/api/bridge/reserves';
const contract = `https://basescan.org/address/${WFAIR_ADDRESS}`;

function ExternalLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="bridge-link">
      {children}
      <RiArrowRightUpLine width={18} height={18} fill="currentColor" aria-hidden />
    </a>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const { copied, copy } = useCopyToClipboard();
  const Icon = copied ? RiCheckLine : RiFileCopyLine;
  return (
    <button
      className="bridge-copy"
      type="button"
      onClick={() => void copy(value)}
      aria-label={copied ? 'Copied' : label}
    >
      <Icon width={19} height={19} fill="currentColor" aria-hidden />
    </button>
  );
}

function ReserveSnapshot() {
  const { locale } = useTranslation();
  const { data, isPending, isFetching, isError, refetch } = useBridgeReserves();
  return (
    <section id="reserves" className="faircoin-editorial-dark bridge-reserves text-foreground">
      <div className="bridge-split container">
        <div>
          <h2 className="bridge-heading text-section">Bridge reserves</h2>
          <p className="text-body-lg text-muted-foreground">
            The operator holds FAIR in custody. Compare the balance it reports with the supply of
            WFAIR on Base at the same point in time.
          </p>
          <div className="bridge-links">
            <ExternalLink href={origin + reserves}>Snapshot data</ExternalLink>
            <ExternalLink href={`${FAIRCOIN_EXPLORER_URL}/bridge`}>Explorer</ExternalLink>
          </div>
        </div>
        <div>
          {data ? (
            <>
              <dl className="bridge-balances">
                <div>
                  <dt>FAIR in custody</dt>
                  <dd>{formatBridgeAmount(data.fairCustodySats, 8, locale)}</dd>
                </div>
                <div>
                  <dt>WFAIR on Base</dt>
                  <dd>{formatBridgeAmount(data.wfairSupplyWei, WFAIR_DECIMALS, locale)}</dd>
                </div>
              </dl>
              <p className="text-sm text-muted-foreground">
                Snapshot from{' '}
                <time dateTime={data.snapshotAt}>
                  {new Intl.DateTimeFormat(locale, {
                    dateStyle: 'long',
                    timeStyle: 'short',
                    timeZone: 'UTC',
                  }).format(new Date(data.snapshotAt))}{' '}
                  UTC
                </time>
                {isError && ' · Could not refresh'}
              </p>
              {!data.pegHealthy && (
                <p role="alert">
                  The operator flagged a problem with backing at the time of this snapshot.
                </p>
              )}
            </>
          ) : (
            <div>
              <p role="status" className="text-intro">
                {isPending ? 'Checking the last snapshot…' : 'Reserve figures are unavailable.'}
              </p>
              {!isPending && (
                <button
                  type="button"
                  className="bridge-link"
                  disabled={isFetching}
                  onClick={() => void refetch()}
                >
                  {isFetching ? 'Checking…' : 'Try again'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

type Endpoint = {
  title: string;
  path: string;
  description: string;
  body?: Record<string, string>;
  id?: string;
};

const endpoints: readonly Endpoint[] = [
  {
    title: 'Check service status',
    path: '/health',
    description: 'Check whether the bridge service is responding.',
  },
  {
    title: 'Read the reserve snapshot',
    path: reserves,
    description:
      'Read the last recorded supply, custody balance and timestamp. The service returns 503 before the first snapshot.',
  },
  {
    id: 'deposit',
    title: 'Request a deposit address',
    path: '/api/bridge/deposit/intent',
    description:
      'Request a deposit address for a Base recipient. Use the returned ID to follow the deposit.',
    body: { baseAddress: '0x…' },
  },
  {
    title: 'Track a deposit',
    path: '/api/bridge/deposit/status/:id',
    description: 'Look up a deposit by its intent ID.',
  },
  {
    title: 'Track a withdrawal',
    path: '/api/bridge/withdrawal/status/:burnTxHash',
    description: 'Track the FairCoin payout using the transaction hash of a WFAIR burn on Base.',
  },
  {
    title: 'Create a purchase order',
    path: '/api/buy/quote',
    description:
      'Create a purchase order and get payment instructions for the requested amount of FAIR.',
    body: { fairAmount: '10', paymentCurrency: 'USDC_BASE', fairDestinationAddress: 'F…' },
  },
  {
    title: 'Look up a purchase',
    path: '/api/buy/status/:id',
    description: 'Check the progress of a purchase using its order ID.',
  },
];

function EndpointRow({ endpoint }: { endpoint: Endpoint }) {
  const { id, path, description, body } = endpoint;
  const url = origin + path;
  const curl = body
    ? [
        `curl -X POST '${url}'`,
        "-H 'content-type: application/json'",
        `-d '${JSON.stringify(body)}'`,
      ].join(' \\\n  ')
    : `curl '${url}'`;
  return (
    <details
      open={
        id && typeof window !== 'undefined' && window.location.hash === `#${id}` ? true : undefined
      }
      name="bridge-api"
      className="bridge-endpoint"
    >
      <summary>
        <span>{endpoint.title}</span>
        <RiAddLine width={22} height={22} fill="currentColor" aria-hidden />
      </summary>
      <div id={id} className="pb-6">
        <p className="mb-4 text-muted-foreground">{description}</p>
        <p dir="ltr" className="flex items-baseline gap-3 text-sm [overflow-wrap:anywhere]">
          <span className="text-primary font-semibold">{body ? 'POST' : 'GET'}</span>
          <code>{path}</code>
        </p>
        <div className="bridge-code">
          <code dir="ltr">{curl}</code>
          <CopyButton label={`Copy curl command for ${path}`} value={curl} />
        </div>
        {!body && !path.includes(':') && <ExternalLink href={url}>Open response</ExternalLink>}
      </div>
    </details>
  );
}

function DeveloperReference() {
  return (
    <section id="api" className="bridge-api">
      <div className="bridge-split container">
        <div>
          <h2 className="bridge-heading text-section">Bridge API</h2>
          <p className="text-body-lg text-muted-foreground">
            Choose a request to see the cURL example. Replace the addresses and IDs before you run
            it.
          </p>
          <div className="bridge-links">
            <ExternalLink href={source}>Source code</ExternalLink>
            <a href="#deposit" className="bridge-link">
              Deposit API{' '}
              <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
            </a>
          </div>
        </div>
        <div className="bridge-reference">
          {endpoints.map((endpoint) => (
            <EndpointRow key={endpoint.path} endpoint={endpoint} />
          ))}
        </div>
      </div>
    </section>
  );
}

export default function BridgeContent() {
  const page = useSceneAnchor<HTMLDivElement>();
  const href = useFairCoinHref();
  return (
    <div ref={page} className="faircoin-bridge font-sans text-foreground" style={palette}>
      <BridgeStory />
      <ReserveSnapshot />
      <section className="bridge-contract" id="contract">
        <div className="bridge-split container">
          <div>
            <h2 className="bridge-heading text-section">WFAIR on Base</h2>
            <p className="text-body-lg text-muted-foreground">
              Check the token address before using WFAIR. The bridge is custodial and experimental.
              It has not been independently audited.
            </p>
          </div>
          <div>
            <h3 className="font-medium text-intro">Contract address</h3>
            <div className="bridge-code">
              <code dir="ltr">{WFAIR_ADDRESS}</code>
              <CopyButton value={WFAIR_ADDRESS} label="Copy WFAIR contract address" />
            </div>
            <div className="bridge-links">
              <ExternalLink href={contract}>BaseScan</ExternalLink>
              <ExternalLink href="/tokenlist.json">Token list</ExternalLink>
              <ExternalLink
                href={`https://app.uniswap.org/swap?outputCurrency=${WFAIR_ADDRESS}&chain=base`}
              >
                Trade on Uniswap
              </ExternalLink>
            </div>
          </div>
        </div>
      </section>
      <DeveloperReference />
      <div id="explore" className="bridge-ending faircoin-editorial-dark text-foreground">
        <FairCoinSculpture pose="signature" className="bridge-signature" />
        <h2 className="bridge-heading text-page">More from FairCoin</h2>
        <div className="bridge-links">
          <Link to={href('/')} className="bridge-button">
            Explore FairCoin
            <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
          </Link>
          <Link to={href('/wallet/')} className="bridge-link">
            Get FAIRWallet
            <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
          </Link>
          <Link className="bridge-link" to={href('/buy/')}>
            Buy FairCoin <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
