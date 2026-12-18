import { expect, mock, test } from 'bun:test';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { createFaircoinBridgeRouter } from './faircoinBridge.js';

const snapshot = {
  at: '2026-11-25T05:42:17.061Z',
  wfairSupplyWei: '5000000000000000000000',
  fairCustodySats: '1140999705400',
  pegHealthy: true,
};

async function withEndpoint(
  upstream: Parameters<typeof createFaircoinBridgeRouter>[0],
  run: (url: string) => Promise<void>,
) {
  const app = express();
  app.use('/api/faircoin/bridge', createFaircoinBridgeRouter(upstream));
  const site = app.listen(0, '127.0.0.1');
  try {
    await once(site, 'listening');
    const { port } = site.address() as AddressInfo;
    await run(`http://127.0.0.1:${port}/api/faircoin/bridge/reserves`);
  } finally {
    site.close();
  }
}

test('one fixed, anonymous read serves only the public reserve fields', async () => {
  const upstream = mock(async (_url: string, _options: RequestInit) =>
    Response.json({ ...snapshot, extra: 'ignored' }),
  );
  await withEndpoint(upstream, async (url) => {
    const response = await fetch(`${url}?target=other`, {
      headers: { cookie: 'session=local', authorization: 'Bearer local' },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toMatch(/^public, max-age=\d+$/);
    expect(await response.json()).toEqual(snapshot);
    expect(await (await fetch(url)).json()).toEqual(snapshot);
    expect((await fetch(url, { method: 'POST' })).status).toBe(404);
    expect(upstream).toHaveBeenCalledTimes(1);
    expect(upstream.mock.calls[0]).toEqual([
      'https://bridge.fairco.in/api/bridge/reserves',
      { redirect: 'error', signal: expect.any(AbortSignal) },
    ]);
  });
});

test('missing, inconsistent or oversized snapshots never imply that reserves are healthy', async () => {
  for (const upstream of [
    async () => new Response(null, { status: 503 }),
    async () => Response.json({ ...snapshot, fairCustodySats: '0' }),
    async () => Response.json({ ...snapshot, padding: 'x'.repeat(4096) }),
    async () => new Response('invalid json'),
    async () => {
      throw new Error('upstream timeout');
    },
  ]) {
    await withEndpoint(upstream, async (url) => {
      const response = await fetch(url);
      expect(response.status).toBe(503);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(response.headers.get('retry-after')).toBe('5');
      expect(await response.json()).toEqual({ error: 'Bridge reserves unavailable' });
    });
  }
});
