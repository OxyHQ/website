import { describe, expect, spyOn, test } from 'bun:test';
import { parseBridgeReserves } from '../server/contracts/faircoinBridge';
import * as client from '../src/api/client';
import { fetchBridgeReserves, formatBridgeAmount } from '../src/hooks/use-faircoin-bridge-stats';

const snapshot = {
  at: '2026-11-25T05:42:17.061Z',
  fairCustodySats: '1140999705400',
  wfairSupplyWei: '5000000000000000000000',
  deltaSats: '640999705400',
  pegHealthy: true,
};

describe('FairCoin reserve snapshots', () => {
  test('normalizes the public bridge timestamp and accepts the older name', () => {
    const { at, deltaSats, ...balances } = snapshot;
    const expected = { ...balances, snapshotAt: at };
    expect(parseBridgeReserves(snapshot)).toEqual(expected);
    expect(parseBridgeReserves(expected)).toEqual(expected);
  });

  test('preserves zero values and a reported shortfall', () => {
    const empty = { ...snapshot, fairCustodySats: '0', wfairSupplyWei: '0', deltaSats: '0' };
    expect(parseBridgeReserves(empty)?.fairCustodySats).toBe('0');
    expect(
      parseBridgeReserves({
        ...empty,
        wfairSupplyWei: '10000000000',
        deltaSats: '-1',
        pegHealthy: false,
      })?.pegHealthy,
    ).toBe(false);
  });

  test('never shows a healthy status with invalid or inconsistent data', () => {
    for (const body of [
      null,
      {},
      { ...snapshot, at: undefined },
      { ...snapshot, at: '2026-02-30T00:00:00Z' },
      { ...snapshot, pegHealthy: undefined },
      { ...snapshot, pegHealthy: 'true' },
      { ...snapshot, fairCustodySats: null },
      { ...snapshot, wfairSupplyWei: 0 },
      { ...snapshot, deltaSats: '1' },
      { ...snapshot, fairCustodySats: '0', wfairSupplyWei: '1', deltaSats: '0' },
    ]) {
      expect(parseBridgeReserves(body)).toBeNull();
    }
    for (const value of ['', ' ', '-1', '1.2', '1e9', '0x10', '4'.repeat(79)]) {
      expect(parseBridgeReserves({ ...snapshot, fairCustodySats: value })).toBeNull();
      expect(formatBridgeAmount(value, 8, 'en')).toBe('—');
    }
  });

  test('keeps all digits from one sat or wei to balances above Number precision', () => {
    expect(formatBridgeAmount('0', 8, 'en')).toBe('0');
    expect(formatBridgeAmount('1', 8, 'es')).toBe('0,00000001');
    expect(formatBridgeAmount('1', 18, 'en')).toBe('0.000000000000000001');
    expect(formatBridgeAmount(snapshot.fairCustodySats, 8, 'en')).toBe('11,409.997054');
    expect(formatBridgeAmount(snapshot.wfairSupplyWei, 18, 'en')).toBe('5,000');
    expect(formatBridgeAmount('9007199254740993000000000000000001', 18, 'en')).toBe(
      '9,007,199,254,740,993.000000000000000001',
    );
  });
});

test('reads through the website API and throws, rather than returning nothing, when there is no usable reading', async () => {
  const controller = new AbortController();
  const request = spyOn(client, 'apiFetch')
    .mockResolvedValueOnce(snapshot)
    .mockRejectedValueOnce(new Error('No snapshot', { cause: { status: 503 } }))
    .mockRejectedValueOnce(new Error('Gateway error', { cause: { status: 502 } }))
    .mockResolvedValueOnce({ ...snapshot, stale: true, checkedAt: '2027-01-02T07:17:00.000Z' })
    .mockResolvedValueOnce({ ...snapshot, fairCustodySats: '0' });
  try {
    expect(await fetchBridgeReserves(controller.signal)).toMatchObject({
      snapshotAt: snapshot.at,
      stale: false,
    });
    expect(request.mock.calls[0]?.[0]).toBe('/faircoin/bridge/reserves');
    // A query that throws keeps the reading it already holds; returning null would replace it.
    await expect(fetchBridgeReserves(controller.signal)).rejects.toThrow('No snapshot');
    await expect(fetchBridgeReserves(controller.signal)).rejects.toThrow('Gateway error');
    expect(await fetchBridgeReserves(controller.signal)).toMatchObject({
      stale: true,
      checkedAt: '2027-01-02T07:17:00.000Z',
    });
    await expect(fetchBridgeReserves(controller.signal)).rejects.toThrow('Unusable');
    controller.abort();
    expect(request.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  } finally {
    request.mockRestore();
  }
});
