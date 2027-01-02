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
import { useFairCoinCopy, useFairCoinHref, type FairCoinCopy } from '../copy';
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
  const { bridge } = useFairCoinCopy();
  const { copied, copy } = useCopyToClipboard();
  const Icon = copied ? RiCheckLine : RiFileCopyLine;
  return (
    <button
      className="bridge-copy"
      type="button"
      onClick={() => void copy(value)}
      aria-label={copied ? bridge.copied : label}
    >
      <Icon width={19} height={19} fill="currentColor" aria-hidden />
    </button>
  );
}

function ReserveSnapshot() {
  const { locale } = useTranslation();
  const { bridge } = useFairCoinCopy();
  const { data, isPending, isFetching, isError, refetch } = useBridgeReserves();
  return (
    <section id="reserves" className="faircoin-editorial-dark bridge-reserves text-foreground">
      <div className="bridge-split container">
        <div>
          <h2 className="bridge-heading text-section">{bridge.reservesTitle}</h2>
          <p className="text-body-lg text-muted-foreground">{bridge.reservesBody}</p>
          <div className="bridge-links">
            <ExternalLink href={origin + reserves}>{bridge.snapshotData}</ExternalLink>
            <ExternalLink href={`${FAIRCOIN_EXPLORER_URL}/bridge`}>{bridge.explorer}</ExternalLink>
          </div>
        </div>
        <div>
          {data ? (
            <>
              <dl className="bridge-balances">
                <div>
                  <dt>{bridge.custody}</dt>
                  <dd>{formatBridgeAmount(data.fairCustodySats, 8, locale)}</dd>
                </div>
                <div>
                  <dt>{bridge.supply}</dt>
                  <dd>{formatBridgeAmount(data.wfairSupplyWei, WFAIR_DECIMALS, locale)}</dd>
                </div>
              </dl>
              <p className="text-sm text-muted-foreground">
                {bridge.snapshotFrom}{' '}
                <time dateTime={data.snapshotAt}>
                  {new Intl.DateTimeFormat(locale, {
                    dateStyle: 'long',
                    timeStyle: 'short',
                    timeZone: 'UTC',
                  }).format(new Date(data.snapshotAt))}{' '}
                  UTC
                </time>
              </p>
              {(data.stale || isError) && (
                <p role="status" className="text-sm">
                  {bridge.staleNotice}
                </p>
              )}
              {!data.pegHealthy && <p role="alert">{bridge.pegAlert}</p>}
            </>
          ) : (
            <div>
              <p role="status" className="text-intro">
                {isPending ? bridge.checking : bridge.unavailable}
              </p>
              {!isPending && (
                <button
                  type="button"
                  className="bridge-link"
                  disabled={isFetching}
                  onClick={() => void refetch()}
                >
                  {isFetching ? bridge.retrying : bridge.retry}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

type EndpointKey = keyof FairCoinCopy['bridge']['endpoints'];

type Endpoint = {
  key: EndpointKey;
  path: string;
  body?: Record<string, string>;
  /** The anchor `#deposit` opens, and the row that links to the deposit page. */
  id?: string;
};

const endpoints: readonly Endpoint[] = [
  { key: 'health', path: '/health' },
  { key: 'reserves', path: reserves },
  {
    key: 'deposit',
    id: 'deposit',
    path: '/api/bridge/deposit/intent',
    body: { baseAddress: '0x…' },
  },
  { key: 'depositStatus', path: '/api/bridge/deposit/status/:id' },
  { key: 'withdrawalStatus', path: '/api/bridge/withdrawal/status/:burnTxHash' },
  {
    key: 'buyQuote',
    path: '/api/buy/quote',
    body: { fairAmount: '10', paymentCurrency: 'USDC_BASE', fairDestinationAddress: 'F…' },
  },
  { key: 'buyStatus', path: '/api/buy/status/:id' },
];

function EndpointRow({ endpoint }: { endpoint: Endpoint }) {
  const { bridge } = useFairCoinCopy();
  const href = useFairCoinHref();
  const { id, path, body } = endpoint;
  const { title, description } = bridge.endpoints[endpoint.key];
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
        <span>{title}</span>
        <RiAddLine width={22} height={22} fill="currentColor" aria-hidden />
      </summary>
      <div id={id} className="pb-6">
        <p className="mb-4 text-muted-foreground">{description}</p>
        {id === 'deposit' && (
          <p className="mb-4">
            <Link to={href('/bridge/deposit/')} className="bridge-link">
              {bridge.openDepositPage}{' '}
              <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
            </Link>
          </p>
        )}
        <p dir="ltr" className="flex items-baseline gap-3 text-sm [overflow-wrap:anywhere]">
          <span className="text-primary font-semibold">{body ? 'POST' : 'GET'}</span>
          <code>{path}</code>
        </p>
        <div className="bridge-code">
          <code dir="ltr">{curl}</code>
          <CopyButton label={`${bridge.copyCurl} ${path}`} value={curl} />
        </div>
        {!body && !path.includes(':') && (
          <ExternalLink href={url}>{bridge.openResponse}</ExternalLink>
        )}
      </div>
    </details>
  );
}

function DeveloperReference() {
  const { bridge } = useFairCoinCopy();
  return (
    <section id="api" className="bridge-api">
      <div className="bridge-split container">
        <div>
          <h2 className="bridge-heading text-section">{bridge.apiTitle}</h2>
          <p className="text-body-lg text-muted-foreground">{bridge.apiBody}</p>
          <div className="bridge-links">
            <ExternalLink href={source}>{bridge.sourceCode}</ExternalLink>
            <a href="#deposit" className="bridge-link">
              {bridge.depositApi}{' '}
              <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
            </a>
          </div>
        </div>
        <div className="bridge-reference">
          {endpoints.map((endpoint) => (
            <EndpointRow key={endpoint.key} endpoint={endpoint} />
          ))}
        </div>
      </div>
    </section>
  );
}

export default function BridgeContent() {
  const page = useSceneAnchor<HTMLDivElement>();
  const { bridge } = useFairCoinCopy();
  const href = useFairCoinHref();
  return (
    <div ref={page} className="faircoin-bridge font-sans text-foreground" style={palette}>
      <BridgeStory />
      <ReserveSnapshot />
      <section className="bridge-contract" id="contract">
        <div className="bridge-split container">
          <div>
            <h2 className="bridge-heading text-section">{bridge.contractTitle}</h2>
            <p className="text-body-lg text-muted-foreground">{bridge.contractBody}</p>
          </div>
          <div>
            <h3 className="font-medium text-intro">{bridge.contractAddress}</h3>
            <div className="bridge-code">
              <code dir="ltr">{WFAIR_ADDRESS}</code>
              <CopyButton value={WFAIR_ADDRESS} label={bridge.copyContract} />
            </div>
            <div className="bridge-links">
              <ExternalLink href={contract}>{bridge.baseScan}</ExternalLink>
              <ExternalLink href="/tokenlist.json">{bridge.tokenList}</ExternalLink>
              <ExternalLink
                href={`https://app.uniswap.org/swap?outputCurrency=${WFAIR_ADDRESS}&chain=base`}
              >
                {bridge.uniswap}
              </ExternalLink>
            </div>
          </div>
        </div>
      </section>
      <DeveloperReference />
      <div id="explore" className="bridge-ending faircoin-editorial-dark text-foreground">
        <FairCoinSculpture pose="signature" className="bridge-signature" />
        <h2 className="bridge-heading text-page">{bridge.moreTitle}</h2>
        <div className="bridge-links">
          <Link to={href('/')} className="bridge-button">
            {bridge.exploreFairCoin}
            <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
          </Link>
          <Link to={href('/wallet/')} className="bridge-link">
            {bridge.getWallet}
            <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
          </Link>
          <Link className="bridge-link" to={href('/buy/')}>
            {bridge.buyFairCoin}{' '}
            <RiArrowRightLine width={18} height={18} fill="currentColor" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
