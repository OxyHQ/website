/**
 * Oxy's support desk: the Gemies chat dialog, opened on Oxana (`@gemies/sdk`'s `support` option).
 * Everything here is public and fixed, so it is code, never a variable (AGENTS.md).
 * `SupportMessenger` owns the launcher and the dialog, `support-visitor.ts` a signed-out person's
 * way in.
 */

export const SUPPORT_API_URL = 'https://api.gemies.ai';
export const SUPPORT_TENANT_ID = 'oxy';
/** The human contact; it stays on /help and in the dialog whatever the chat does (EU DSA Art. 12). */
export const SUPPORT_EMAIL = 'support@oxy.so';

/** Oxy's support gemie, an ordinary gemie of Gemies. */
export const SUPPORT_GEMIE = {
  agentId: '01a2d51f-01f7-759f-9ca5-06c6d1582b0d',
  name: 'Oxana',
} as const;

/** Cloudflare Turnstile's public site key for oxy.so. Its secret lives in the Gemies API. */
export const TURNSTILE_SITE_KEY = '0x4AAAAAAHNoXLBk8FAdaJQz';

/** Where support never appears: the FairCoin brand and the admin area. */
export function isSupportDisabledPath(pathname: string, onFairCoinHost: boolean): boolean {
  return onFairCoinHost || pathname === '/admin' || pathname.startsWith('/admin/');
}
