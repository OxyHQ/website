/**
 * When each file in a repository last changed, from git.
 *
 * The sitemap's `lastmod` has to be a date something actually changed. Build
 * time is not one: every deploy would claim every page moved, and a crawler
 * that learns that stops reading the field.
 *
 * Every checkout this build reads is shallow (CI's own, and the docs source
 * clones), where `git log -- <file>` answers with the one commit it has. So a
 * shallow repository gets a second, bare, blob-less clone holding the whole
 * history (commits and trees only), which leaves the working copy untouched.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const CACHE_DIR = path.resolve(import.meta.dir, '..', 'node_modules', '.git-history');

function git(cwd: string, args: string[]): string {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 256 * 1024 * 1024,
  });
}

/** A directory whose `git log` sees all of `commit`'s history. */
function historyRoot(repoRoot: string, commit: string): string {
  if (git(repoRoot, ['rev-parse', '--is-shallow-repository']).trim() !== 'true') return repoRoot;
  const origin = git(repoRoot, ['remote', 'get-url', 'origin']).trim();
  const dest = path.join(CACHE_DIR, `${origin.replace(/[^A-Za-z0-9]+/g, '-')}.git`);
  if (!existsSync(dest)) {
    mkdirSync(CACHE_DIR, { recursive: true });
    git(CACHE_DIR, ['clone', '--quiet', '--bare', '--filter=blob:none', origin, dest]);
  }
  try {
    git(dest, ['cat-file', '-e', `${commit}^{commit}`]);
  } catch {
    git(dest, ['fetch', '--quiet', '--filter=blob:none', 'origin', commit]);
  }
  return dest;
}

/** Parse `git log --format=%x00%cI --name-only`, newest commit first. */
export function parseGitLogDates(log: string): Map<string, string> {
  const dates = new Map<string, string>();
  for (const block of log.split('\0')) {
    const [date, ...files] = block.split('\n');
    if (!date) continue;
    for (const file of files) {
      if (file && !dates.has(file)) dates.set(file, date);
    }
  }
  return dates;
}

export interface GitDates {
  /** The commit date of `commit` itself. */
  head: string;
  /** Repository-relative path → ISO date of the last commit that touched it. */
  files: Map<string, string>;
}

const cache = new Map<string, GitDates>();

/**
 * Dates for every file reachable from `commit`. A history that cannot be
 * fetched (offline, or a commit the remote does not have yet) leaves `files`
 * empty, and callers fall back to `head`: the date of the newest change the
 * checkout can vouch for.
 */
export function gitDates(repoRoot: string, commit = 'HEAD'): GitDates {
  const sha = git(repoRoot, ['rev-parse', `${commit}^{commit}`]).trim();
  const key = `${path.resolve(repoRoot)}@${sha}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const head = git(repoRoot, ['log', '-1', '--format=%cI', sha]).trim();
  let files = new Map<string, string>();
  try {
    files = parseGitLogDates(
      git(historyRoot(repoRoot, sha), [
        '-c',
        'core.quotePath=false',
        'log',
        '--no-renames',
        '--format=%x00%cI',
        '--name-only',
        sha,
      ]),
    );
  } catch (err) {
    console.warn(`[git-dates] no history for ${repoRoot}: ${(err as Error).message}`);
  }
  const result = { head, files };
  cache.set(key, result);
  return result;
}
