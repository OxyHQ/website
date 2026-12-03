/**
 * The FairCoin private interest intake, as the owner approved it.
 *
 * Preparing the pages does not activate the intake: `enabled` is the switch,
 * and a value here is a reviewed commit, not an environment variable. Turning
 * it on needs an assigned reviewer, a retention period of 1–365 days and the
 * public privacy email (`docs/FAIRCOIN-PARTICIPATION.md`).
 */
export interface FaircoinParticipationSettings {
  enabled: boolean;
  reviewer: string;
  retentionDays: number;
  privacyContact: string;
}

/** Mutable only so the route tests can close and reopen the intake. */
export const FAIRCOIN_PARTICIPATION: FaircoinParticipationSettings = {
  enabled: true,
  reviewer: 'Nate Isern',
  retentionDays: 30,
  privacyContact: 'oxy@oxy.so',
};
