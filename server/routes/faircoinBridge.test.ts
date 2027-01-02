import { expect, mock, spyOn, test } from 'bun:test';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { eq } from 'drizzle-orm';
import { parseServedBridgeReserves } from '../contracts/faircoinBridge.js';
import { db } from '../db/postgres.js';
import { faircoinBridgeReserves } from '../db/schema/index.js';
import {
  createFaircoinBridgeRouter,
  databaseReserveStore,
  type ReserveStore,
  type StoredReserves,
} from './faircoinBridge.js';

const snapshot = {
  at: '2027-01-02T07:10:00.000Z',
  wfairSupplyWei: '5000000000000000000000',
  fairCustodySats: '1140999705400',
  pegHealthy: true,
};
const newer = { ...snapshot, at: '2027-01-02T07:40:00.000Z', fairCustodySats: '1141999705400' };
const START = Date.parse('2027-01-02T07:18:00.000Z');

type Upstream = Parameters<typeof createFaircoinBridgeRouter>[0];

function memoryStore(initial: StoredReserves | null = null) {
  const state = { value: initial };
  const store: ReserveStore = {
    load: mock(async () => state.value),
    save: mock(async (value: StoredReserves) => {
      state.value = value;
    }),
  };
  return { state, store };
}

/**
 * A clock the test moves by hand. The short retry delays only yield; the
 * grace period for a slow refresh never runs out unless a test says so.
 */
function clock() {
  const time = { now: START };
  return {
    time,
    options: {
      now: () => time.now,
      sleep: (ms: number) =>
        ms >= 2000
          ? new Promise<void>(() => {})
          : new Promise<void>((resolve) => setTimeout(resolve, 0)),
    },
  };
}

async function withEndpoint(
  upstream: Upstream,
  options: NonNullable<Parameters<typeof createFaircoinBridgeRouter>[1]>,
  run: (url: string) => Promise<void>,
) {
  const app = express();
  app.use('/api/faircoin/bridge', createFaircoinBridgeRouter(upstream, options));
  const site = app.listen(0, '127.0.0.1');
  try {
    await once(site, 'listening');
    const { port } = site.address() as AddressInfo;
    await run(`http://127.0.0.1:${port}/api/faircoin/bridge/reserves`);
  } finally {
    site.close();
  }
}

const down = () => new Response('{"error":"internal"}', { status: 500 });

test('one fixed, anonymous read serves only the public reserve fields', async () => {
  const upstream = mock(async (_url: string, _options: RequestInit) =>
    Response.json({ ...snapshot, extra: 'ignored' }),
  );
  const { options } = clock();
  await withEndpoint(upstream, { ...options, store: memoryStore().store }, async (url) => {
    const response = await fetch(`${url}?target=other`, {
      headers: { cookie: 'session=local', authorization: 'Bearer local' },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('public, max-age=30');
    const fresh = {
      ...snapshot,
      stale: false,
      checkedAt: new Date(START).toISOString(),
    };
    expect(await response.json()).toEqual(fresh);
    expect(await (await fetch(url)).json()).toEqual(fresh);
    expect((await fetch(url, { method: 'POST' })).status).toBe(404);
    expect(upstream).toHaveBeenCalledTimes(1);
    expect(upstream.mock.calls[0]).toEqual([
      'https://bridge.fairco.in/api/bridge/reserves',
      { redirect: 'error', signal: expect.any(AbortSignal) },
    ]);
  });
});

test('with nothing to show, missing, inconsistent or oversized snapshots never imply healthy reserves', async () => {
  for (const upstream of [
    async () => new Response(null, { status: 503 }),
    async () => Response.json({ ...snapshot, fairCustodySats: '0' }),
    async () => Response.json({ ...snapshot, padding: 'x'.repeat(4096) }),
    async () => new Response('invalid json'),
    async () => {
      throw new Error('upstream timeout');
    },
  ]) {
    const { options } = clock();
    await withEndpoint(upstream, { ...options, store: memoryStore().store }, async (url) => {
      const response = await fetch(url);
      expect(response.status).toBe(503);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(response.headers.get('retry-after')).toBe('5');
      expect(await response.json()).toEqual({ error: 'Bridge reserves unavailable' });
    });
  }
});

test('retries a bridge outage within one request, then serves the recovered snapshot', async () => {
  const responses = [down(), new Response(null, { status: 429 }), Response.json(snapshot)];
  const upstream = mock(async () => responses.shift() as Response);
  const { options } = clock();
  await withEndpoint(upstream, { ...options, store: memoryStore().store }, async (url) => {
    const response = await fetch(url);
    expect(response.status).toBe(200);
    expect((await response.json()).stale).toBe(false);
    expect(upstream).toHaveBeenCalledTimes(3);
  });
});

test('gives up after three reads, and does not retry an answer that retrying cannot fix', async () => {
  for (const [reply, calls] of [
    [down, 3],
    [() => new Response(null, { status: 404 }), 1],
    [() => Response.json({ ...snapshot, fairCustodySats: '0' }), 1],
    [() => new Response('invalid json'), 1],
  ] as const) {
    const upstream = mock(async () => reply());
    const { options } = clock();
    await withEndpoint(upstream, { ...options, store: memoryStore().store }, async (url) => {
      expect((await fetch(url)).status).toBe(503);
      expect(upstream).toHaveBeenCalledTimes(calls);
    });
  }
});

test('keeps the last good snapshot through an outage and marks it stale', async () => {
  const replies: (() => Response)[] = [() => Response.json(snapshot), down, down, down];
  const upstream = mock(async () => (replies.shift() as () => Response)());
  const { time, options } = clock();
  const { store } = memoryStore();
  await withEndpoint(upstream, { ...options, store }, async (url) => {
    expect((await (await fetch(url)).json()).stale).toBe(false);
    time.now += 31_000;

    const response = await fetch(url);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('public, max-age=5');
    const body = await response.json();
    // The original reading and when it was read: never relabelled as current.
    expect(body).toEqual({
      ...snapshot,
      stale: true,
      checkedAt: new Date(START).toISOString(),
    });
    expect(upstream).toHaveBeenCalledTimes(4);

    // Inside the backoff nobody hits the bridge again.
    expect((await (await fetch(url)).json()).stale).toBe(true);
    expect(upstream).toHaveBeenCalledTimes(4);
  });
});

test('recovers to fresh data once the bridge answers again', async () => {
  const replies: (() => Response)[] = [() => Response.json(snapshot), down, down, down];
  const upstream = mock(async () => (replies.shift() ?? (() => Response.json(newer)))());
  const { time, options } = clock();
  await withEndpoint(upstream, { ...options, store: memoryStore().store }, async (url) => {
    await fetch(url);
    time.now += 31_000;
    expect((await (await fetch(url)).json()).stale).toBe(true);
    time.now += 6_000;
    const recovered = await (await fetch(url)).json();
    expect(recovered).toEqual({
      ...newer,
      stale: false,
      checkedAt: new Date(time.now).toISOString(),
    });
  });
});

test('backs off while the bridge stays down and tells callers when to return', async () => {
  const upstream = mock(async () => down());
  const { time, options } = clock();
  await withEndpoint(upstream, { ...options, store: memoryStore().store }, async (url) => {
    const waits: (string | null)[] = [];
    for (const step of [0, 5_000, 10_000, 20_000, 30_000]) {
      time.now += step;
      waits.push((await fetch(url)).headers.get('retry-after'));
    }
    expect(waits).toEqual(['5', '10', '20', '30', '30']);
    expect(upstream).toHaveBeenCalledTimes(15);
  });
});

test('a restart does not lose the last good snapshot', async () => {
  const { store } = memoryStore();
  const first = clock();
  await withEndpoint(
    async () => Response.json(snapshot),
    { ...first.options, store },
    async (url) => {
      await fetch(url);
    },
  );
  await Bun.sleep(5); // The write is not awaited by the request.
  expect(store.save).toHaveBeenCalledTimes(1);

  // A new process: empty memory, bridge down.
  const second = clock();
  second.time.now += 3_600_000;
  await withEndpoint(
    async () => down(),
    { ...second.options, store },
    async (url) => {
      const body = await (await fetch(url)).json();
      expect(body).toEqual({
        ...snapshot,
        stale: true,
        checkedAt: new Date(START).toISOString(),
      });
    },
  );
});

test('an unreachable store costs nothing but persistence', async () => {
  const store: ReserveStore = {
    load: async () => {
      throw new Error('database down');
    },
    save: async () => {
      throw new Error('database down');
    },
  };
  const warn = spyOn(console, 'warn').mockImplementation(() => {});
  try {
    const { options } = clock();
    await withEndpoint(
      async () => Response.json(snapshot),
      { ...options, store },
      async (url) => {
        expect((await fetch(url)).status).toBe(200);
      },
    );
    await withEndpoint(
      async () => down(),
      { ...options, store },
      async (url) => {
        expect((await fetch(url)).status).toBe(503);
      },
    );
    const logged = warn.mock.calls.flat().join(' ');
    expect(logged).not.toContain('database down');
  } finally {
    warn.mockRestore();
  }
});

test('answers with the older snapshot rather than wait for a slow bridge', async () => {
  let release: () => void = () => {};
  const hang = new Promise<void>((resolve) => {
    release = resolve;
  });
  const replies: (() => Promise<Response>)[] = [
    async () => Response.json(snapshot),
    async () => {
      await hang;
      return Response.json(newer);
    },
  ];
  const upstream = mock(async () => (replies.shift() as () => Promise<Response>)());
  const { time } = clock();
  // The grace period passes at once; the short retry delays are not used here.
  const options = { now: () => time.now, sleep: async () => {} };
  await withEndpoint(upstream, { ...options, store: memoryStore().store }, async (url) => {
    await fetch(url);
    time.now += 31_000;
    const waiting = await (await fetch(url)).json();
    expect(waiting.stale).toBe(true);
    expect(waiting.at).toBe(snapshot.at);
    release();
    await Bun.sleep(20);
    expect((await (await fetch(url)).json()).at).toBe(newer.at);
  });
});

test('the website reads freshness, and an older API without it counts as current', () => {
  const served = { ...snapshot, stale: true, checkedAt: '2027-01-02T07:17:00.000Z' };
  expect(parseServedBridgeReserves(served)).toMatchObject({
    stale: true,
    checkedAt: '2027-01-02T07:17:00.000Z',
    snapshotAt: snapshot.at,
  });
  expect(parseServedBridgeReserves(snapshot)).toMatchObject({
    stale: false,
    checkedAt: snapshot.at,
  });
  expect(parseServedBridgeReserves({ ...served, stale: 'yes' })?.stale).toBe(false);
  expect(parseServedBridgeReserves({ ...served, fairCustodySats: '0' })).toBeNull();
  expect(parseServedBridgeReserves(null)).toBeNull();
});

test('the database store round-trips one row and ignores a row that no longer validates', async () => {
  expect(await databaseReserveStore.load()).toBeNull();
  const reserves = {
    wfairSupplyWei: snapshot.wfairSupplyWei,
    fairCustodySats: snapshot.fairCustodySats,
    snapshotAt: snapshot.at,
    pegHealthy: true,
  };
  await databaseReserveStore.save({ snapshot: reserves, checkedAt: START });
  await databaseReserveStore.save({
    snapshot: { ...reserves, snapshotAt: newer.at },
    checkedAt: START + 1000,
  });
  expect(await db.select().from(faircoinBridgeReserves)).toHaveLength(1);
  expect(await databaseReserveStore.load()).toEqual({
    snapshot: { ...reserves, snapshotAt: newer.at },
    checkedAt: START + 1000,
  });

  await db
    .update(faircoinBridgeReserves)
    .set({ snapshot: { ...reserves, fairCustodySats: '0' } })
    .where(eq(faircoinBridgeReserves.key, 'reserves'));
  expect(await databaseReserveStore.load()).toBeNull();
});
