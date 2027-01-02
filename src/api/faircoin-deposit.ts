/**
 * Bridge service client for the FAIR → WFAIR deposit page (`/bridge/deposit/`).
 *
 * Mirrors the bridge `POST /api/bridge/deposit/intent` and
 * `GET /api/bridge/deposit/status/:id` endpoints (faircoin-bridge,
 * `services/bridge/src/api/deposit.ts`). The page never asks for an intent by
 * itself: `requestDepositIntent` runs only when the reader submits the form.
 */
import { getBridgeBaseUrl } from './faircoin-bridge';

export const DEPOSIT_STATUSES = [
  'AWAITING',
  'DETECTED',
  'CONFIRMED',
  'MINTING',
  'MINTED',
  'FAILED',
] as const;

export type DepositStatus = (typeof DEPOSIT_STATUSES)[number];

/** The bridge stops emitting updates once a deposit reaches one of these. */
export const TERMINAL_DEPOSIT_STATUSES: ReadonlySet<DepositStatus> = new Set<DepositStatus>([
  'MINTED',
  'FAILED',
]);

export interface DepositIntentResponse {
  id: string;
  baseAddress: string;
  /** The FairCoin address the reader sends FAIR to. */
  fairAddress: string;
  hdIndex: number;
  status: DepositStatus;
}

export interface DepositStatusResponse {
  id: string;
  baseAddress: string;
  fairAddress: string;
  status: DepositStatus;
  fairTxid: string | null;
  fairConfirmations: number;
  /** Satoshis, as a decimal string; `"0"` until a deposit is seen. */
  amountSats: string;
  baseMintTxHash: string | null;
  createdAt: string;
  updatedAt: string;
}

/** A failed call to the bridge: the HTTP status (0 when offline) and its machine-readable slug. */
export class DepositApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  constructor(message: string, status: number, code: string | null) {
    super(message);
    this.name = 'DepositApiError';
    this.status = status;
    this.code = code;
  }
}

interface BridgeErrorBody {
  error?: string;
  code?: string;
  message?: string;
}

async function fail(response: Response): Promise<never> {
  let body: BridgeErrorBody = {};
  try {
    body = (await response.json()) as BridgeErrorBody;
  } catch {
    // An error without a JSON body still carries its status.
  }
  const code = body.code ?? body.error ?? null;
  throw new DepositApiError(
    body.message ?? body.error ?? `Bridge API error: ${response.status}`,
    response.status,
    code,
  );
}

async function send(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${getBridgeBaseUrl()}${path}`, init);
  } catch (err) {
    throw new DepositApiError(
      err instanceof Error ? err.message : 'network_error',
      0,
      'network_error',
    );
  }
}

/** Ask the bridge for a deposit address that mints WFAIR to `baseAddress`. */
export async function requestDepositIntent(baseAddress: string): Promise<DepositIntentResponse> {
  const response = await send('/api/bridge/deposit/intent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ baseAddress }),
  });
  if (!response.ok) return fail(response);
  return (await response.json()) as DepositIntentResponse;
}

/** The current state of the deposit with this intent ID. Safe to call repeatedly. */
export async function getDepositStatus(id: string): Promise<DepositStatusResponse> {
  const response = await send(`/api/bridge/deposit/status/${encodeURIComponent(id)}`);
  if (!response.ok) return fail(response);
  return (await response.json()) as DepositStatusResponse;
}
