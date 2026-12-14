/**
 * Usernames across the Oxy ecosystem are all-lowercase: the backend refuses
 * uppercase and every existing name was backfilled. Nothing here stores or maps
 * an old spelling — a mixed-case `/u/Nate` is just `/u/nate` spelled with the
 * wrong case, so it is rewritten by rule.
 */

/** The one spelling of a username on this site. */
export function normalizeUsername(username: string): string {
  return username.toLowerCase();
}

/**
 * A profile URL path (no origin), always with the lowercase username, e.g.
 * `profilePath('Nate', 'followers')` -> `/u/nate/followers`.
 */
export function profilePath(username: string, section?: 'followers' | 'following'): string {
  const base = `/u/${encodeURIComponent(normalizeUsername(username))}`;
  return section ? `${base}/${section}` : base;
}

/** `/u/<username>…`, optionally behind a locale prefix, split into its parts. */
const PROFILE_PATH = /^(\/[a-z]{2})?(\/u\/)([^/]+)(\/.*)?$/;

/**
 * The lowercase counterpart of a profile path (`/u/:username`, with or without
 * a locale prefix, a trailing slash or a sub-page), or `null` when the path is
 * not a profile path or its username is already lowercase. Only the username
 * segment changes, so the locale, sub-page and trailing slash stay as asked.
 * The edge answers a non-null result with a 301.
 */
export function lowercaseProfilePath(pathname: string): string | null {
  const match = PROFILE_PATH.exec(pathname);
  if (!match) return null;
  const [, locale = '', marker, segment, rest = ''] = match;
  let decoded: string;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    // Malformed percent-encoding is not a username; leave it to the SPA.
    return null;
  }
  const lower = normalizeUsername(decoded);
  if (lower === decoded) return null;
  return `${locale}${marker}${encodeURIComponent(lower)}${rest}`;
}
