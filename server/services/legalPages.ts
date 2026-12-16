import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '../db/postgres.js';
import { newObjectId } from '../db/schema/columns.js';
import { pages, translations } from '../db/schema/index.js';
import {
  hashLegalContent,
  LEGAL_TRANSLATION_LOCALES,
  type LegalContent,
  type LegalSection as Section,
} from './legalContent.js';

export { hashLegalContent, LEGAL_TRANSLATION_LOCALES };

/* ──────────────────────────────────────────────
 * Legal pages: `content/legal/*.cms.json` is the source, the `pages` row is the copy.
 *
 * The prerendered page reads the JSON at build time; browsers that run
 * JavaScript read the CMS row through `GET /api/pages/:slug`. Editing only the
 * JSON therefore published a new clause to crawlers and the old one to people,
 * until someone replaced the row by hand with a token.
 *
 * Translations (`content/legal/<locale>/*.cms.json`) are written by the same
 * sync to the `translations` rows the API overlays for `?locale=`.
 *
 * `syncLegalPages` closes that gap on the normal path: the server calls it
 * after migrations at every boot (`server/index.ts`), and
 * `bun run legal:sync [--dry-run]` calls the same code by hand. A legal edit is
 * a change to the JSON in a PR; the deploy that ships it writes the row.
 * ──────────────────────────────────────────── */

interface LegalDocument extends LegalContent {
  slug: string;
  promptPhrases: string[];
}

interface LegalTranslation extends LegalContent {
  slug: string;
  locale: string;
  /** `hashLegalContent` of the English file this was translated from. */
  sourceHash: string;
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
  /** Locales with a translated file beside the English one. */
  translations?: readonly string[];
  /**
   * The headings of a published structure this file may replace, although it
   * drops or renames sections. Only a row showing exactly these headings is
   * restructured; any other stored structure stays under the append-only guard.
   */
  restructuredFrom?: readonly string[];
}

/**
 * `restructuredFrom` of the Terms below is the structure published until
 * 12 December 2026, with one annex per product (Annex A to F), before the Terms
 * became one generic document with sections 23 to 25 and a model withdrawal form.
 * The other documents' lists are older structures (3 December 2026: documents
 * moved from same-page second-language blocks to translated copies).
 */
export const LEGAL_PAGES: readonly LegalPageSpec[] = [
  {
    file: 'terms.cms.json',
    slug: 'legal-terms',
    sectionCount: 27,
    anchors: {
      12: '11. Paid services',
      24: '23. Federation, recommendations, badges and paid promotion',
      25: '24. Payments for merchants and wallets',
      26: '25. Bundles, credits and storage',
      27: 'Model withdrawal form',
    },
    translations: LEGAL_TRANSLATION_LOCALES,
    restructuredFrom: [
      'Introduction',
      '1. What these Terms cover',
      '2. Who can use Oxy',
      '3. Your Oxy account',
      '4. Your content',
      '5. Rules of conduct',
      '6. How we moderate',
      '7. Reporting illegal or rule-breaking content (notice and action)',
      '8. Statement of reasons',
      '9. Complaints about our decisions',
      '10. Out-of-court dispute settlement',
      '11. Paid services',
      '12. AI features',
      '13. Developers and connected apps',
      '14. Young people',
      '15. Our software and our rights',
      '16. Availability and changes to the Services',
      '17. Ending your use',
      '18. Disclaimers and liability',
      '19. Governing law and disputes',
      '20. Changes to these Terms',
      '21. General',
      '22. Contact',
      'Annex A: Mention',
      'Annex B: Peable',
      'Annex D: Oxy One',
      'Annex C: Model withdrawal form',
      'Annex E: Gemies credits',
      'Annex F: Allo Plus',
    ],
  },
  {
    file: 'privacy.cms.json',
    slug: 'legal-privacy',
    sectionCount: 22,
    anchors: {},
    translations: LEGAL_TRANSLATION_LOCALES,
  },
  {
    file: 'health-privacy.cms.json',
    slug: 'legal-health-privacy',
    sectionCount: 9,
    anchors: {},
    translations: LEGAL_TRANSLATION_LOCALES,
  },
  {
    file: 'crowdsource-terms.cms.json',
    slug: 'legal-crowdsource-terms',
    sectionCount: 2,
    anchors: {},
    translations: LEGAL_TRANSLATION_LOCALES,
    restructuredFrom: [
      'CrowdSource Terms of Use — User & Juror Terms / Términos de uso de CrowdSource — Usuarios y jurados',
      'PART A — ENGLISH',
      'PARTE B — ESPAÑOL',
    ],
  },
  {
    file: 'crowdsource-privacy.cms.json',
    slug: 'legal-crowdsource-privacy',
    sectionCount: 2,
    anchors: {},
    translations: LEGAL_TRANSLATION_LOCALES,
    restructuredFrom: [
      'CrowdSource Privacy Notice / Aviso de privacidad de CrowdSource',
      'ENGLISH',
      'ESPAÑOL',
    ],
  },
  {
    file: 'crowdsource-api.cms.json',
    slug: 'legal-crowdsource-api',
    sectionCount: 3,
    anchors: {},
    translations: LEGAL_TRANSLATION_LOCALES,
    restructuredFrom: [
      'CrowdSource API Terms and Data Processing Agreement (Template) / Términos de API y Encargo de tratamiento (plantilla)',
      'PART 1 — API TERMS',
      'PART 2 — DATA PROCESSING AGREEMENT (GDPR art. 28)',
      'PARTE 3 — RESUMEN EN ESPAÑOL',
    ],
  },
  {
    file: 'crowdsource-integrators.cms.json',
    slug: 'legal-crowdsource-integrators',
    sectionCount: 12,
    anchors: {},
    translations: LEGAL_TRANSLATION_LOCALES,
    // The headings published until 14 December 2026, before "Reputation" was
    // renamed to Ethos in the title and in section 1.
    restructuredFrom: [
      'CrowdSource reputation — legal rules for integrators',
      '1. Where reputation lives',
      '2. Before you get a key',
      '3. Users and consent',
      '4. What you may send',
      '5. How points are calculated',
      '6. Juries, appeals and notices',
      '7. Anti-collusion (you must enforce the evidence side)',
      '8. Prohibited use',
      '9. Councils',
      '10. Mentions of the gold check',
      '11. Contact',
    ],
  },
  {
    file: 'crowdsource-catalog.cms.json',
    slug: 'legal-crowdsource-catalog',
    sectionCount: 7,
    anchors: {},
    translations: LEGAL_TRANSLATION_LOCALES,
    restructuredFrom: [
      'Points Catalog — Legal Rules / Reglas legales del catálogo de puntos',
      '1. Rules for all contexts / Reglas comunes',
      '2. Anti-collusion / Anticoliusión',
      '3. NEVER add or subtract points for / NUNCA suman ni restan puntos',
      '4. Generic catalog (base values, before weight and decays) / Catálogo genérico (base, antes de peso y caídas)',
      '5. Context rules / Reglas por contexto',
      '6. Governance',
    ],
  },
  {
    file: 'crowdsource-council.cms.json',
    slug: 'legal-crowdsource-council',
    sectionCount: 2,
    anchors: {},
    translations: LEGAL_TRANSLATION_LOCALES,
    restructuredFrom: [
      'Convenio de colaboración con ayuntamientos — Plantilla / Council Collaboration Agreement (Template)',
      'Cláusulas',
    ],
  },
  {
    file: 'ethos-thresholds.cms.json',
    slug: 'legal-ethos-thresholds',
    sectionCount: 10,
    anchors: {},
    translations: LEGAL_TRANSLATION_LOCALES,
  },
];

export type LegalSyncStatus = 'created' | 'updated' | 'unchanged' | 'refused';

export interface LegalSyncResult {
  slug: string;
  /** Set for a translation; absent for the English page row. */
  locale?: string;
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
 * a section at the end but never drops or reorders one, unless the row shows
 * exactly the structure the spec says this file replaces.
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
  const replaced = spec.restructuredFrom;
  const restructures =
    replaced !== undefined &&
    stored?.length === replaced.length &&
    stored.every((section, index) => headingOf(section) === replaced[index]);
  if (stored && !restructures) {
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

/** Why this translation must not be written, or null. */
export function translationProblem(
  english: LegalContent,
  translation: Pick<LegalTranslation, 'sourceHash' | 'sections'>,
): string | null {
  if (translation.sections.length !== english.sections.length) {
    return `has ${translation.sections.length} sections, English has ${english.sections.length}`;
  }
  const { hash } = hashLegalContent(english);
  if (translation.sourceHash !== hash) {
    return `was translated from ${translation.sourceHash.slice(0, 12)}, English is ${hash.slice(0, 12)}`;
  }
  return null;
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

function reportLine(result: LegalSyncResult): string {
  return (
    `[legal-sync] ${result.slug}${result.locale ? ` (${result.locale})` : ''}: ${result.status}` +
    `${result.dryRun ? ' (dry run)' : ''}` +
    ` hash ${result.oldHash?.slice(0, 12) ?? 'none'} -> ${result.newHash.slice(0, 12)}` +
    `, ${result.oldBytes ?? 0} -> ${result.newBytes} bytes` +
    (result.reason ? `: ${result.reason}` : '')
  );
}

/**
 * Write one locale's translation to the `translations` row the API overlays on
 * the page. `documentId` is undefined only in a dry run that would create the page.
 */
async function syncTranslation(
  tx: Transaction,
  spec: LegalPageSpec,
  locale: string,
  directory: URL,
  english: LegalDocument,
  documentId: string | undefined,
  dryRun: boolean,
): Promise<LegalSyncResult> {
  const url = new URL(`${locale}/${spec.file.split('/').pop()}`, new URL(spec.file, directory));
  const file = JSON.parse(readFileSync(url, 'utf8')) as LegalTranslation;
  if (file.slug !== spec.slug || file.locale !== locale) {
    throw new Error(
      `${url.pathname} declares "${file.slug}" (${file.locale}), expected "${spec.slug}"`,
    );
  }
  const fields = { title: file.title, description: file.description, sections: file.sections };
  const next = hashLegalContent(fields);
  const [row] = documentId
    ? await tx
        .select()
        .from(translations)
        .where(
          and(
            eq(translations.locale, locale),
            eq(translations.collectionName, 'pages'),
            eq(translations.documentId, documentId),
          ),
        )
        .limit(1)
    : [];
  const previous = row ? hashLegalContent(row.fields as unknown as LegalContent) : null;
  const result: LegalSyncResult = {
    slug: spec.slug,
    locale,
    status: 'unchanged',
    oldHash: previous?.hash ?? null,
    newHash: next.hash,
    oldBytes: previous?.bytes ?? null,
    newBytes: next.bytes,
    dryRun,
  };
  if (previous?.hash === next.hash) return result;
  const problem = translationProblem(english, file);
  if (problem) return { ...result, status: 'refused', reason: problem };
  result.status = row ? 'updated' : 'created';
  if (!dryRun && documentId) {
    if (row) {
      await tx
        .update(translations)
        .set({ fields, updatedAt: new Date() })
        .where(eq(translations._id, row._id));
    } else {
      await tx
        .insert(translations)
        .values({ _id: newObjectId(), locale, collectionName: 'pages', documentId, fields });
    }
  }
  return result;
}

async function syncOne(
  spec: LegalPageSpec,
  directory: URL,
  dryRun: boolean,
  log: (line: string) => void,
): Promise<LegalSyncResult[]> {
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
    let documentId = row?._id;

    if (previous?.hash !== next.hash) {
      const problem = structureProblem(spec, document.sections, row?.sections ?? null);
      if (problem) {
        // The row keeps the old English, so its translations are left with it.
        result.status = 'refused';
        result.reason = problem;
        log(reportLine(result));
        return [result];
      }
      result.status = row ? 'updated' : 'created';
      if (!dryRun) {
        const content = {
          title: document.title,
          description: document.description,
          sections: document.sections,
          promptPhrases: document.promptPhrases,
        };
        if (row) {
          await tx
            .update(pages)
            .set({ ...content, updatedAt: new Date() })
            .where(eq(pages._id, row._id));
        } else {
          documentId = newObjectId();
          await tx.insert(pages).values({ _id: documentId, slug: spec.slug, ...content });
        }
      }
    }
    log(reportLine(result));

    const results = [result];
    for (const locale of spec.translations ?? []) {
      const translated = await syncTranslation(
        tx,
        spec,
        locale,
        directory,
        document,
        documentId,
        dryRun,
      );
      log(reportLine(translated));
      results.push(translated);
    }
    return results;
  });
}

/**
 * Write each legal document to its page row, and each translation to its
 * translation row, when the content differs.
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
    for (const result of await syncOne(spec, directory, dryRun, log)) {
      if (result.status === 'refused') {
        const locale = result.locale ? ` (${result.locale})` : '';
        console.error(`[legal-sync] refused ${spec.slug}${locale}: ${result.reason}`);
      }
      results.push(result);
    }
  }
  return results;
}
