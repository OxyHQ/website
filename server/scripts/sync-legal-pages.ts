/**
 * Writes `content/legal/*.cms.json` to the legal `pages` rows by hand.
 *
 *   bun run legal:sync --dry-run   report the hashes and what would change
 *   bun run legal:sync             write the rows whose content differs
 *
 * The server runs the same sync at every boot, so a deploy publishes a legal
 * edit without this; the command is for a dry run before a PR merges and for a
 * database a deploy has not reached. Talks to the database in `DATABASE_URL`.
 * Exits 1 when a document is refused (docs/LEGAL-SYNC.md).
 */
import { closeDatabase } from '../db/postgres.js';
import { syncLegalPages } from '../services/legalPages.js';

const USAGE = 'usage: legal:sync [--dry-run]';

async function main(args: string[]): Promise<number> {
  const unknown = args.filter((arg) => arg !== '--dry-run');
  if (unknown.length > 0) {
    process.stderr.write(`unknown argument ${unknown[0]}\n${USAGE}\n`);
    return 2;
  }
  const results = await syncLegalPages({ dryRun: args.includes('--dry-run') });
  return results.some((result) => result.status === 'refused') ? 1 : 0;
}

let code = 1;
try {
  code = await main(process.argv.slice(2));
} catch (error) {
  console.error('[legal-sync] failed:', error);
} finally {
  await closeDatabase();
}
process.exit(code);
