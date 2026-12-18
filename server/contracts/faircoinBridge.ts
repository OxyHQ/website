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
