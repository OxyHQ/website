/**
 * Shared HTTP plumbing for the FairCoin bridge at https://bridge.fairco.in.
 *
 * Every FairCoin page that talks to the bridge (`/buy`, `/unwrap`, `/bridge`)
 * reads its origin and error shape from here.
 */
const BRIDGE_BASE_URL = 'https://bridge.fairco.in';

/** Bridge origin for every FairCoin bridge caller. Owned here; imported elsewhere. */
export function getBridgeBaseUrl(): string {
  return BRIDGE_BASE_URL;
}

/**
 * A structured error from the bridge: the HTTP status plus the machine-readable
 * `code`, so the UI can pick a sentence instead of printing the server's text.
 * Status `0` means the request never reached the bridge.
 */
export class BridgeApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  constructor(message: string, status: number, code: string | null) {
    super(message);
    this.name = 'BridgeApiError';
    this.status = status;
    this.code = code;
  }
}

interface BridgeErrorBody {
  error?: string;
  code?: string;
  message?: string;
  reason?: string;
}

async function errorFrom(response: Response): Promise<BridgeApiError> {
  let body: BridgeErrorBody = {};
  try {
    body = (await response.json()) as BridgeErrorBody;
  } catch {
    // A non-JSON error body still has a status.
  }
  const code = body.reason ?? body.code ?? body.error ?? null;
  return new BridgeApiError(
    body.message ?? body.reason ?? body.error ?? `Bridge API error: ${response.status}`,
    response.status,
    code,
  );
}

export async function bridgeRequest(
  path: string,
  init?: RequestInit,
): Promise<{ status: number; json: unknown }> {
  let response: Response;
  try {
    response = await fetch(`${getBridgeBaseUrl()}${path}`, { cache: 'no-store', ...init });
  } catch (err) {
    throw new BridgeApiError(
      err instanceof Error ? err.message : 'network_error',
      0,
      'network_error',
    );
  }
  if (!response.ok) throw await errorFrom(response);
  return { status: response.status, json: (await response.json()) as unknown };
}

export function bridgeGet(path: string, signal?: AbortSignal) {
  return bridgeRequest(path, { signal });
}

export function bridgePost(path: string, body: unknown) {
  return bridgeRequest(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}
