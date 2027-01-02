import { Readable } from 'node:stream';
import { readResponseJson } from '@oxy.so/core/server';
import { eq } from 'drizzle-orm';
import { Router } from 'express';
import {
  type BridgeReserves,
  parseBridgeReserves,
  type ServedBridgeReserves,
} from '../contracts/faircoinBridge.js';
import { db } from '../db/postgres.js';
import { faircoinBridgeReserves, newObjectId } from '../db/schema/index.js';

// The upstream does not grant browser access from oxy.so. Only this public
// read belongs here. Wallet requests and credentials never cross this route.
const RESERVES_URL = 'https://bridge.fairco.in/api/bridge/reserves';
const STORE_KEY = 'reserves';
const MAX_BYTES = 4096;
/** How long a good snapshot is served without asking the bridge again. */
const CACHE_SECONDS = 30;
/** Wait after the first failed refresh; doubles per consecutive failure. */
const RETRY_SECONDS = 5;
const MAX_RETRY_SECONDS = 30;
/** One refresh: up to this many reads, spaced by RETRY_DELAYS_MS, within the budget. */
const ATTEMPT_TIMEOUT_MS = 3_000;
const RETRY_DELAYS_MS = [300, 900];
const REFRESH_BUDGET_MS = 8_000;
/** With an older snapshot in hand, how long a request waits for a refresh before serving it. */
const STALE_GRACE_MS = 2_500;

type ReadSnapshot = (url: string, options: RequestInit) => Promise<Response>;
type Read = { kind: 'ok'; snapshot: BridgeReserves } | { kind: 'retry' } | { kind: 'reject' };

export interface StoredReserves {
  snapshot: BridgeReserves;
  /** Epoch milliseconds of the last successful read from the bridge. */
  checkedAt: number;
}

/** Where the last good snapshot outlives a restart. */
export interface ReserveStore {
  load(): Promise<StoredReserves | null>;
  save(value: StoredReserves): Promise<void>;
}

export const databaseReserveStore: ReserveStore = {
  async load() {
    const [row] = await db
      .select()
      .from(faircoinBridgeReserves)
      .where(eq(faircoinBridgeReserves.key, STORE_KEY))
      .limit(1);
    // Validated again: a row is only ever as good as the check it passed.
    const snapshot = row ? parseBridgeReserves(row.snapshot) : null;
    return row && snapshot ? { snapshot, checkedAt: row.fetchedAt.getTime() } : null;
  },
  async save({ snapshot, checkedAt }) {
    const fetchedAt = new Date(checkedAt);
    await db
      .insert(faircoinBridgeReserves)
      .values({ _id: newObjectId(), key: STORE_KEY, snapshot, fetchedAt })
      .onConflictDoUpdate({
        target: faircoinBridgeReserves.key,
        set: { snapshot, fetchedAt, updatedAt: new Date() },
      });
  },
};

export interface FaircoinBridgeOptions {
  store?: ReserveStore;
  /** Replaced in tests so retries and the grace period do not take real time. */
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

/** A read that says whether trying again could help: outages and throttling yes, a refusal or a bad body no. */
async function readSnapshot(request: ReadSnapshot, timeoutMs: number): Promise<Read> {
  let response: Response;
  try {
    response = await request(RESERVES_URL, {
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return { kind: 'retry' };
  }
  try {
    if (response.status !== 200 || !response.body) {
      await response.body?.cancel();
      return response.status >= 500 || response.status === 429
        ? { kind: 'retry' }
        : { kind: 'reject' };
    }
    const body = await readResponseJson(Readable.from(response.body), {
      maxBytes: MAX_BYTES,
      timeoutMs,
    });
    if (body.kind !== 'ok') return { kind: 'reject' };
    const snapshot = parseBridgeReserves(body.value);
    return snapshot ? { kind: 'ok', snapshot } : { kind: 'reject' };
  } catch {
    return { kind: 'retry' }; // The connection broke mid-body.
  }
}

export function createFaircoinBridgeRouter(
  request: ReadSnapshot = fetch,
  {
    store = databaseReserveStore,
    sleep = (ms) =>
      new Promise((resolve) => {
        setTimeout(resolve, ms).unref();
      }),
    now = Date.now,
  }: FaircoinBridgeOptions = {},
): Router {
  const router = Router();
  /** The newest snapshot that passed validation; never replaced by a failure. */
  let lastGood: StoredReserves | null = null;
  let pending: Promise<void> | undefined;
  let nextAttemptAt = 0;
  let failures = 0;

  async function readWithRetries(): Promise<BridgeReserves | null> {
    const deadline = now() + REFRESH_BUDGET_MS;
    for (let attempt = 0; ; attempt++) {
      const remaining = deadline - now();
      const result = await readSnapshot(
        request,
        Math.max(1, Math.min(ATTEMPT_TIMEOUT_MS, remaining)),
      );
      if (result.kind === 'ok') return result.snapshot;
      const delay = RETRY_DELAYS_MS[attempt];
      if (result.kind === 'reject' || delay === undefined || deadline - now() <= delay) return null;
      await sleep(delay);
    }
  }

  async function refresh() {
    const snapshot = await readWithRetries();
    if (snapshot) {
      const saved = { snapshot, checkedAt: now() };
      lastGood = saved;
      failures = 0;
      nextAttemptAt = now() + CACHE_SECONDS * 1000;
      // Best effort: the database being down must not take the page down.
      Promise.resolve()
        .then(() => store.save(saved))
        .catch((error: unknown) => {
          console.warn('[faircoin-bridge] could not store the reserve snapshot:', errorName(error));
        });
      return;
    }
    failures += 1;
    nextAttemptAt = now() + retrySeconds() * 1000;
    console.warn(`[faircoin-bridge] reserves unavailable (failure ${failures})`);
    // After a restart the memory is empty; the stored snapshot still beats nothing.
    lastGood ??= await store.load().catch((error: unknown) => {
      console.warn('[faircoin-bridge] could not load the stored snapshot:', errorName(error));
      return null;
    });
  }

  const retrySeconds = () =>
    Math.min(RETRY_SECONDS * 2 ** Math.max(0, failures - 1), MAX_RETRY_SECONDS);

  router.get('/reserves', async (_req, res) => {
    // One upstream read shared by simultaneous visitors.
    if (!pending && now() >= nextAttemptAt) {
      pending = refresh()
        .catch(() => undefined)
        .finally(() => {
          pending = undefined;
        });
    }
    if (pending) {
      // An older snapshot is enough to answer while the refresh finishes.
      await (lastGood ? Promise.race([pending, sleep(STALE_GRACE_MS)]) : pending);
    }
    if (!lastGood) {
      return res
        .status(503)
        .set('Cache-Control', 'no-store')
        .set('Retry-After', String(retrySeconds()))
        .json({ error: 'Bridge reserves unavailable' });
    }
    // Old unless the latest refresh succeeded: an older snapshot is never
    // presented as the latest reading.
    const stale = failures > 0 || pending !== undefined;
    const { snapshotAt, ...amounts } = lastGood.snapshot;
    const ttl = stale ? RETRY_SECONDS : Math.max(0, Math.floor((nextAttemptAt - now()) / 1000));
    const body: Omit<ServedBridgeReserves, 'snapshotAt'> & { at: string } = {
      at: snapshotAt,
      ...amounts,
      stale,
      checkedAt: new Date(lastGood.checkedAt).toISOString(),
    };
    return res.set('Cache-Control', `public, max-age=${ttl}`).json(body);
  });

  return router;
}

/** Errors from the database can quote parameters; log only what kind of failure it was. */
function errorName(error: unknown) {
  return error instanceof Error ? error.name : 'Error';
}
