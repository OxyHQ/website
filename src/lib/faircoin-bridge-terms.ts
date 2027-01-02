/**
 * The smallest deposit the bridge mints WFAIR for, in whole FAIR. It is the
 * bridge's own `MIN_DEPOSIT_FAIR` (faircoin-bridge, `services/bridge/src/config.ts`),
 * which the site cannot read at runtime, so the notice on `/bridge/` states it.
 * `scripts/faircoin-bridge-notice.test.ts` keeps every language's copy on it.
 */
export const BRIDGE_MIN_DEPOSIT_FAIR = 10;
