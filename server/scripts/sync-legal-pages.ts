/**
 * Writes legal documents (`content/legal/*.cms.json`) to their `pages` rows by hand.
 *
 *   bun run legal:sync --dry-run                      every document in LEGAL_PAGES
 *   bun run legal:sync                                write the rows whose content differs
 *   bun run legal:sync --slug legal-x --file x.json   one document, e.g. a page not yet in LEGAL_PAGES
 *
 * The server runs the same sync at every boot, so a deploy publishes a legal
 * edit without this; the command is for a dry run before a PR merges and for a
 * database a deploy has not reached. Talks to the database in `DATABASE_URL`.
 * Exits 1 when a document is refused (docs/LEGAL-SYNC.md).
 */
import { closeDatabase } from '../db/postgres.js';
import { resolveLegalSpec, syncLegalPages } from '../services/legalPages.js';

const USAGE = 'usage: legal:sync [--dry-run] [--slug <slug>] [--file <path>]';

function option(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

async function main(args: string[]): Promise<number> {
  const slug = option(args, '--slug');
  const file = option(args, '--file');
  const rest = args.filter((arg, index) => {
    const previous = args[index - 1];
    return (
      arg !== '--dry-run' &&
      arg !== '--slug' &&
      arg !== '--file' &&
      previous !== '--slug' &&
      previous !== '--file'
    );
  });
  if (
    rest.length > 0 ||
    args.includes('--slug') !== (slug !== undefined) ||
    args.includes('--file') !== (file !== undefined)
  ) {
    process.stderr.write(
      `${rest.length > 0 ? `unknown argument ${rest[0]}` : 'missing value'}\n${USAGE}\n`,
    );
    return 2;
  }
  const specs = slug || file ? [resolveLegalSpec({ slug, file })] : undefined;
  const results = await syncLegalPages({ dryRun: args.includes('--dry-run'), specs });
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
