import { Readable } from 'node:stream';
import { readResponseJson } from '@oxy.so/core/server';
import { Router } from 'express';
import { type BridgeReserves, parseBridgeReserves } from '../contracts/faircoinBridge.js';

// The upstream does not grant browser access from oxy.so. Only this public
// read belongs here. Wallet requests and credentials never cross this route.
const RESERVES_URL = 'https://bridge.fairco.in/api/bridge/reserves';
const TIMEOUT_MS = 5_000;
const CACHE_SECONDS = 30;
const RETRY_SECONDS = 5;

type ReadSnapshot = (url: string, options: RequestInit) => Promise<Response>;

async function readSnapshot(request: ReadSnapshot) {
  const response = await request(RESERVES_URL, {
    redirect: 'error',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status !== 200 || !response.body) {
    await response.body?.cancel();
    return null;
  }
  const body = await readResponseJson(Readable.from(response.body), {
    maxBytes: 4096,
    timeoutMs: TIMEOUT_MS,
  });
  return body.kind === 'ok' ? parseBridgeReserves(body.value) : null;
}

export function createFaircoinBridgeRouter(request: ReadSnapshot = fetch): Router {
  const router = Router();
  let pending: Promise<BridgeReserves | null> | undefined;
  let expiresAt = 0;

  router.get('/reserves', async (_req, res) => {
    // One upstream read shared by simultaneous visitors. A failed refresh
    // never re-labels an old snapshot as the latest available data.
    if (!pending || Date.now() >= expiresAt) {
      expiresAt = Infinity;
      pending = readSnapshot(request)
        .catch(() => null)
        .then((snapshot) => {
          expiresAt = Date.now() + (snapshot ? CACHE_SECONDS : RETRY_SECONDS) * 1000;
          return snapshot;
        });
    }
    const snapshot = await pending;
    if (!snapshot) {
      return res
        .status(503)
        .set('Cache-Control', 'no-store')
        .set('Retry-After', String(RETRY_SECONDS))
        .json({ error: 'Bridge reserves unavailable' });
    }
    const { snapshotAt, ...amounts } = snapshot;
    const ttl = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
    return res.set('Cache-Control', `public, max-age=${ttl}`).json({ at: snapshotAt, ...amounts });
  });

  return router;
}
