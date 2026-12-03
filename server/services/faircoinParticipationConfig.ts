import { z } from 'zod';
import {
  FAIRCOIN_PARTICIPATION,
  type FaircoinParticipationSettings,
} from '../constants/faircoinParticipation.js';

const enabledConfig = z.object({
  reviewer: z.string().trim().min(1).max(160),
  retentionDays: z.number().int().min(1).max(365),
  privacyContact: z.string().trim().toLowerCase().email().max(254),
});

/** Explicit activation, independent of landing publication and pilot status. */
export function readFaircoinParticipationConfig(
  settings: Readonly<FaircoinParticipationSettings> = FAIRCOIN_PARTICIPATION,
) {
  if (!settings.enabled) return { enabled: false as const };
  const result = enabledConfig.safeParse({
    reviewer: settings.reviewer,
    retentionDays: settings.retentionDays,
    privacyContact: settings.privacyContact,
  });
  if (!result.success) {
    // Configuration values may identify the reviewer. Do not include them.
    throw new Error(
      'FairCoin applications require an assigned reviewer, retention of 1–365 days and a privacy contact email',
    );
  }
  return { enabled: true as const, ...result.data };
}
