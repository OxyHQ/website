import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { eq, sql } from 'drizzle-orm';
import { db } from '../db/postgres.js';
import { newObjectId } from '../db/schema/columns.js';
import { pages } from '../db/schema/index.js';

/* ──────────────────────────────────────────────
 * Legal pages: `content/legal/*.cms.json` is the source, the `pages` row is the copy.
 *
 * The prerendered page reads the JSON at build time; browsers that run
 * JavaScript read the CMS row through `GET /api/pages/:slug`. Editing only the
 * JSON therefore published a new clause to crawlers and the old one to people,
 * until someone replaced the row by hand with a token.
 *
 * `syncLegalPages` closes that gap on the normal path: the server calls it
 * after migrations at every boot (`server/index.ts`), and
 * `bun run legal:sync [--dry-run]` calls the same code by hand. A legal edit is
 * a change to the JSON in a PR; the deploy that ships it writes the row.
 * ──────────────────────────────────────────── */

/** One section as the CMS stores it. */
type Section = Record<string, unknown> & { heading?: unknown };

interface LegalDocument {
  slug: string;
  title: string;
  description: string;
  sections: Section[];
  promptPhrases: string[];
}

/**
 * What a legal document must keep: how many sections it has and which heading
 * sits behind each in-page anchor. The page renders section `n` (1-based) as
 * `#section-n`, so those anchors are linked from the Terms themselves, from
 * product pages and from emails already sent. A PR that changes a pinned value
 * changes the spec in the same diff, where a reviewer sees it.
 */
export interface LegalPageSpec {
  file: string;
  slug: string;
  sectionCount: number;
  /** Anchor number (`section-<n>`, 1-based) to the exact heading it must show. */
  anchors: Record<number, string>;
}

export const LEGAL_PAGES: readonly LegalPageSpec[] = [
  {
    file: 'terms.cms.json',
    slug: 'legal-terms',
    sectionCount: 29,
    anchors: {
      12: '11. Paid services',
      26: 'Annex D: Oxy One',
      27: 'Annex C: Model withdrawal form',
      28: 'Annex E: Gemies credits',
      29: 'Anexo E: Créditos de Gemies',
    },
  },
  {
    file: 'privacy.cms.json',
    slug: 'legal-privacy',
    sectionCount: 22,
    anchors: {},
  },
  {
    file: 'crowdsource-terms.cms.json',
    slug: 'legal-crowdsource-terms',
    sectionCount: 3,
    anchors: {},
  },
  {
    file: 'crowdsource-privacy.cms.json',
    slug: 'legal-crowdsource-privacy',
    sectionCount: 3,
    anchors: {},
  },
  {
    file: 'crowdsource-api.cms.json',
    slug: 'legal-crowdsource-api',
    sectionCount: 4,
    anchors: {},
  },
  {
    file: 'crowdsource-integrators.cms.json',
    slug: 'legal-crowdsource-integrators',
    sectionCount: 12,
    anchors: {},
  },
  {
    file: 'crowdsource-catalog.cms.json',
    slug: 'legal-crowdsource-catalog',
    sectionCount: 7,
    anchors: {},
  },
  {
    file: 'crowdsource-council.cms.json',
    slug: 'legal-crowdsource-council',
    sectionCount: 2,
    anchors: {},
  },
];

export type LegalSyncStatus = 'created' | 'updated' | 'unchanged' | 'refused';

export interface LegalSyncResult {
  slug: string;
  status: LegalSyncStatus;
  /** Content hash of the stored row, null when there was none. */
  oldHash: string | null;
  /** Content hash of the JSON file. */
  newHash: string;
  oldBytes: number | null;
  newBytes: number;
  /** Why the sync would not write; set when `status` is `refused`. */
  reason?: string;
  /** True when nothing was written because this was a dry run. */
  dryRun: boolean;
}

export interface SyncLegalPagesOptions {
  /** Report what would change without writing. */
  dryRun?: boolean;
  /** The directory holding the `*.cms.json` files. */
  directory?: URL;
  specs?: readonly LegalPageSpec[];
  log?: (line: string) => void;
}

const DEFAULT_DIRECTORY = new URL('../../content/legal/', import.meta.url);

/** JSON with object keys sorted, so the hash ignores the key order `jsonb` does not keep. */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${canonicalJson(entry)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/** The fields the file owns. `_id`, `slug` and the timestamps stay the row's. */
function contentOf(
  document: Pick<LegalDocument, 'title' | 'description' | 'sections' | 'promptPhrases'>,
) {
  return {
    title: document.title,
    description: document.description,
    sections: document.sections,
    promptPhrases: document.promptPhrases,
  };
}

export function hashLegalContent(document: Parameters<typeof contentOf>[0]): {
  hash: string;
  bytes: number;
} {
  const canonical = canonicalJson(contentOf(document));
  return {
    hash: createHash('sha256').update(canonical).digest('hex'),
    bytes: Buffer.byteLength(canonical),
  };
}

function headingOf(section: Section | undefined): string | null {
  return typeof section?.heading === 'string' ? section.heading : null;
}

/**
 * The spec for `legal:sync --slug <slug> --file <path>`.
 *
 * A slug in `LEGAL_PAGES` keeps its pinned count and anchors (`--file` only
 * says where to read it from). Any other page gets a spec made from the file
 * itself: its own section count and no pinned anchors, so the only guard is the
 * published-structure one, which still refuses to drop, rename or reorder
 * sections the row already has. Pin a page in `LEGAL_PAGES` to guard its anchors.
 */
export function resolveLegalSpec(request: { slug?: string; file?: string }): LegalPageSpec {
  const known = LEGAL_PAGES.find((candidate) => candidate.slug === request.slug);
  if (!request.file) {
    if (!known) throw new Error(`unknown slug "${request.slug}": pass --file <path>`);
    return known;
  }
  const file = pathToFileURL(path.resolve(request.file)).href;
  if (known) return { ...known, file };
  const document = JSON.parse(readFileSync(new URL(file), 'utf8')) as LegalDocument;
  const slug = request.slug ?? document.slug;
  if (typeof slug !== 'string' || !slug) throw new Error(`${request.file} names no slug`);
  return { slug, file, sectionCount: document.sections.length, anchors: {} };
}

function readDocument(directory: URL, spec: LegalPageSpec): LegalDocument {
  const document = JSON.parse(readFileSync(new URL(spec.file, directory), 'utf8')) as LegalDocument;
  if (document.slug !== spec.slug) {
    throw new Error(`${spec.file} declares slug "${document.slug}", expected "${spec.slug}"`);
  }
  return { ...document, promptPhrases: document.promptPhrases ?? [] };
}

/**
 * Why this document must not be written, or null. Checks the file against the
 * spec first (count and pinned anchors), then against the stored row: every
 * section already published must keep its place and heading, so a sync can add
 * a section at the end but never drops or reorders one.
 */
export function structureProblem(
  spec: LegalPageSpec,
  incoming: readonly Section[],
  stored: readonly Section[] | null,
): string | null {
  if (incoming.length !== spec.sectionCount) {
    return `${spec.slug} has ${incoming.length} sections, the spec pins ${spec.sectionCount}`;
  }
  for (const [anchor, heading] of Object.entries(spec.anchors)) {
    const actual = headingOf(incoming[Number(anchor) - 1]);
    if (actual !== heading) {
      return `#section-${anchor} would show ${JSON.stringify(actual)}, the spec pins ${JSON.stringify(heading)}`;
    }
  }
  if (stored) {
    if (incoming.length < stored.length) {
      return `${spec.slug} would drop sections: stored ${stored.length}, incoming ${incoming.length}`;
    }
    for (const [index, section] of stored.entries()) {
      const before = headingOf(section);
      const after = headingOf(incoming[index]);
      if (before !== after) {
        return `#section-${index + 1} would change heading from ${JSON.stringify(before)} to ${JSON.stringify(after)}`;
      }
    }
  }
  return null;
}

async function syncOne(
  spec: LegalPageSpec,
  directory: URL,
  dryRun: boolean,
  log: (line: string) => void,
): Promise<LegalSyncResult> {
  const document = readDocument(directory, spec);
  const next = hashLegalContent(document);

  // One transaction under a lock on the slug, so two tasks booting together
  // cannot both write: the second waits, reads the first's content, and finds
  // it equal. An advisory lock rather than `FOR UPDATE`, which locks nothing
  // while the row does not exist yet and would let both tasks insert it.
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`legal-sync:${spec.slug}`}, 0))`,
    );
    const [row] = await tx.select().from(pages).where(eq(pages.slug, spec.slug)).limit(1);
    const previous = row ? hashLegalContent(row) : null;
    const result: LegalSyncResult = {
      slug: spec.slug,
      status: 'unchanged',
      oldHash: previous?.hash ?? null,
      newHash: next.hash,
      oldBytes: previous?.bytes ?? null,
      newBytes: next.bytes,
      dryRun,
    };
    const report = () =>
      log(
        `[legal-sync] ${spec.slug}: ${result.status}${dryRun ? ' (dry run)' : ''}` +
          ` hash ${result.oldHash?.slice(0, 12) ?? 'none'} -> ${next.hash.slice(0, 12)}` +
          `, ${result.oldBytes ?? 0} -> ${next.bytes} bytes` +
          (result.reason ? `: ${result.reason}` : ''),
      );

    if (previous?.hash === next.hash) {
      report();
      return result;
    }
    const problem = structureProblem(spec, document.sections, row?.sections ?? null);
    if (problem) {
      result.status = 'refused';
      result.reason = problem;
      report();
      return result;
    }
    result.status = row ? 'updated' : 'created';
    if (!dryRun) {
      const content = contentOf(document);
      if (row) {
        await tx
          .update(pages)
          .set({ ...content, updatedAt: new Date() })
          .where(eq(pages._id, row._id));
      } else {
        await tx.insert(pages).values({ _id: newObjectId(), slug: spec.slug, ...content });
      }
    }
    report();
    return result;
  });
}

/**
 * Write each legal document to its page row when the content differs.
 *
 * Idempotent: equal content writes nothing, and `updatedAt` moves only on a real
 * change. A document that fails the structure guard is logged and left as it
 * is; the others still sync. Database errors propagate to the caller.
 */
export async function syncLegalPages(
  options: SyncLegalPagesOptions = {},
): Promise<LegalSyncResult[]> {
  const {
    dryRun = false,
    directory = DEFAULT_DIRECTORY,
    specs = LEGAL_PAGES,
    log = console.log,
  } = options;
  const results: LegalSyncResult[] = [];
  for (const spec of specs) {
    const result = await syncOne(spec, directory, dryRun, log);
    if (result.status === 'refused')
      console.error(`[legal-sync] refused ${spec.slug}: ${result.reason}`);
    results.push(result);
  }
  return results;
}
