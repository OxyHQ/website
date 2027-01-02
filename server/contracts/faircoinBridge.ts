import { z } from 'zod';

const WEI_PER_SAT = 10_000_000_000n;
export const rawAmount = /^\d{1,78}$/; // Decimal digits up to the width of an ERC-20 uint256.
const timestamp = z.iso.datetime({ offset: true });
const snapshotSchema = z.object({
  wfairSupplyWei: z.string().regex(rawAmount),
  fairCustodySats: z.string().regex(rawAmount),
  deltaSats: z
    .string()
    .regex(/^-?\d{1,78}$/)
    .optional(),
  pegHealthy: z.boolean(),
  at: timestamp.optional(),
  snapshotAt: timestamp.optional(),
});

export interface BridgeReserves {
  wfairSupplyWei: string;
  fairCustodySats: string;
  snapshotAt: string;
  pegHealthy: boolean;
}

export function parseBridgeReserves(body: unknown): BridgeReserves | null {
  const result = snapshotSchema.safeParse(body);
  if (!result.success) return null;
  const { at, wfairSupplyWei, fairCustodySats, deltaSats, pegHealthy } = result.data;
  // The bridge serves "at". Keep the original website shape for older responses.
  const snapshotAt = at ?? result.data.snapshotAt;
  if (!snapshotAt) return null;

  const supply = BigInt(wfairSupplyWei);
  const custody = BigInt(fairCustodySats);
  // The API reports the delta in whole sats. Check coverage in wei to avoid
  // showing a positive status if the supply exceeds reserves by even one wei.
  if (deltaSats !== undefined && BigInt(deltaSats) !== custody - supply / WEI_PER_SAT) return null;
  if (pegHealthy && supply > custody * WEI_PER_SAT) return null;
  return { wfairSupplyWei, fairCustodySats, snapshotAt, pegHealthy };
}

/** What the website API serves: the bridge's figures plus how current they are. */
export interface ServedBridgeReserves extends BridgeReserves {
  /** True when the bridge did not answer the latest refresh and this is an older read. */
  stale: boolean;
  /** When the website last read the snapshot from the bridge. */
  checkedAt: string;
}

/**
 * Reads the website API's response. An older API that does not report
 * freshness yields `stale: false` and a `checkedAt` equal to the snapshot time.
 */
export function parseServedBridgeReserves(body: unknown): ServedBridgeReserves | null {
  const reserves = parseBridgeReserves(body);
  if (!reserves) return null;
  const { stale, checkedAt } = (body ?? {}) as Record<string, unknown>;
  const checked = timestamp.safeParse(checkedAt);
  return {
    ...reserves,
    stale: stale === true,
    checkedAt: checked.success ? checked.data : reserves.snapshotAt,
  };
}
