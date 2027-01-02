import { jsonb, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import type { BridgeReserves } from '../../contracts/faircoinBridge.js';
import { objectId, timestamps } from './columns.js';

/**
 * The last reserve snapshot the bridge served that passed validation, kept so
 * a restart or a second task can still show it, marked old, while the bridge
 * is down. One row per `key`; public figures only, nothing about a person.
 */
export const faircoinBridgeReserves = pgTable(
  'faircoin_bridge_reserves',
  {
    _id: objectId(),
    key: text().notNull(),
    snapshot: jsonb().$type<BridgeReserves>().notNull(),
    /** When the website last read this snapshot from the bridge. */
    fetchedAt: timestamp({ withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => [uniqueIndex('faircoin_bridge_reserves_key_idx').on(table.key)],
);
