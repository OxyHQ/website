/**
 * The one address of a profile page: every username is lowercase (Oxy ADR 0074), so
 * `/u/Nate` and `/u/nate` are the same page and only the second is canonical.
 *
 * A request for the first is answered by `functions/_middleware.ts` with a 301 to the
 * second, before the app shell is served. Nothing is looked up and nothing remembers the
 * old spelling: it is not a name anybody holds, only a way of writing one, so the rule is
 * the same for every username and needs no list.
 */

/** `/u/:username`, `/u/:username/followers`, `/u/:username/following`, with or without a final slash. */
const PROFILE_PATH = /^\/u\/([^/]+)((?:\/(?:followers|following))?)\/?$/;

/**
 * The lowercase, canonical path (always ending in `/`, as every canonical URL here does)
 * for a profile path that has a capital letter in its username; `null` for any other path,
 * including a profile path that is lowercase already.
 *
 * `bare` is the path without its locale prefix; the caller puts the prefix back.
 */
export function lowercaseProfilePath(bare: string): string | null {
  const match = PROFILE_PATH.exec(bare);
  if (!match) return null;
  let username: string;
  try {
    username = decodeURIComponent(match[1]);
  } catch {
    // A malformed escape names no profile; leave it to the 404 it already gets.
    return null;
  }
  const lowercase = username.toLowerCase();
  if (lowercase === username) return null;
  return `/u/${encodeURIComponent(lowercase)}${match[2]}/`;
}
