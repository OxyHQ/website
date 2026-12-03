import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { eq } from 'drizzle-orm';
import { db } from '../db/postgres.js';
import { pages } from '../db/schema/index.js';
import { resetDatabase } from '../test/helpers.js';
import { ensureApp } from '../test/app.js';
import {
  hashLegalContent,
  LEGAL_PAGES,
  type LegalPageSpec,
  structureProblem,
  syncLegalPages,
} from './legalPages.js';

const SLUG = 'legal-demo';
const spec: LegalPageSpec = {
  file: 'demo.cms.json',
  slug: SLUG,
  sectionCount: 3,
  anchors: { 2: '1. Paid services', 3: 'Annex' },
};
const section = (order: number, heading: string, content = `<p>${heading}</p>`) => ({
  type: 'text',
  order,
  heading,
  content,
});
const document = (overrides: Record<string, unknown> = {}) => ({
  slug: SLUG,
  title: 'Demo Terms',
  description: 'A demo.',
  sections: [section(0, 'Introduction'), section(1, '1. Paid services'), section(2, 'Annex')],
  promptPhrases: [],
  ...overrides,
});

let directory: URL;
let folder: string;
const publish = (value: unknown) =>
  writeFileSync(path.join(folder, spec.file), JSON.stringify(value, null, 2));
const sync = (options: { dryRun?: boolean } = {}) =>
  syncLegalPages({ ...options, directory, specs: [spec], log: () => {} });
const stored = async () => (await db.select().from(pages).where(eq(pages.slug, SLUG)))[0];

beforeAll(async () => {
  await ensureApp();
  folder = mkdtempSync(path.join(tmpdir(), 'legal-sync-'));
  directory = new URL(`${pathToFileURL(folder).href}/`);
});
afterAll(() => rmSync(folder, { recursive: true, force: true }));
beforeEach(async () => {
  await resetDatabase();
  publish(document());
});

describe('syncLegalPages', () => {
  test('creates a missing row, then a second run is a no-op', async () => {
    const [first] = await sync();
    expect(first.status).toBe('created');
    const created = await stored();
    expect(created.sections).toHaveLength(3);

    const [second] = await sync();
    expect(second.status).toBe('unchanged');
    expect(second.oldHash).toBe(second.newHash);
    expect(await stored()).toEqual(created);
  });

  test('two tasks syncing at once write once', async () => {
    const results = (await Promise.all([sync(), sync(), sync()])).flat();
    expect(results.map((result) => result.status).sort()).toEqual([
      'created',
      'unchanged',
      'unchanged',
    ]);
    expect(await db.select().from(pages).where(eq(pages.slug, SLUG))).toHaveLength(1);
  });

  test('writes changed content once and keeps the row id, slug and createdAt', async () => {
    await sync();
    const before = await stored();
    publish(
      document({
        sections: [
          section(0, 'Introduction'),
          section(1, '1. Paid services', '<p>Business Boost allowance</p>'),
          section(2, 'Annex'),
        ],
      }),
    );

    const [updated] = await sync();
    expect(updated.status).toBe('updated');
    expect(updated.oldHash).not.toBe(updated.newHash);
    const after = await stored();
    expect(after._id).toBe(before._id);
    expect(after.slug).toBe(before.slug);
    expect(after.createdAt).toEqual(before.createdAt);
    expect(after.updatedAt.getTime()).toBeGreaterThan(before.updatedAt.getTime());
    expect(JSON.stringify(after.sections)).toContain('Business Boost allowance');

    const [again] = await sync();
    expect(again.status).toBe('unchanged');
    expect(await stored()).toEqual(after);
  });

  test('a key-order difference in the stored row is not a change', async () => {
    await sync();
    const before = await stored();
    // jsonb does not keep key order; the file lists keys differently from the row.
    publish(
      document({
        sections: before.sections.map((entry) => ({
          heading: entry.heading,
          content: entry.content,
          order: entry.order,
          type: entry.type,
        })),
      }),
    );
    expect((await sync())[0].status).toBe('unchanged');
    expect(await stored()).toEqual(before);
  });

  test('dry run reports the change and writes nothing', async () => {
    await sync();
    const before = await stored();
    publish(
      document({
        sections: [
          section(0, 'Introduction', '<p>new</p>'),
          section(1, '1. Paid services'),
          section(2, 'Annex'),
        ],
      }),
    );

    const [result] = await sync({ dryRun: true });
    expect(result).toMatchObject({ status: 'updated', dryRun: true });
    expect(result.newBytes).toBeGreaterThan(0);
    expect(await stored()).toEqual(before);

    expect((await sync({ dryRun: true }))[0].dryRun).toBe(true);
    await db.delete(pages).where(eq(pages.slug, SLUG));
    expect((await sync({ dryRun: true }))[0].status).toBe('created');
    expect(await stored()).toBeUndefined();
  });

  test('refuses a document with another section count and leaves the row alone', async () => {
    await sync();
    const before = await stored();
    publish(document({ sections: [section(0, 'Introduction'), section(1, '1. Paid services')] }));
    const [result] = await sync();
    expect(result.status).toBe('refused');
    expect(result.reason).toContain('2 sections');
    expect(await stored()).toEqual(before);
  });

  test('refuses a document that moves a pinned anchor', async () => {
    await sync();
    const before = await stored();
    publish(
      document({
        sections: [section(0, 'Introduction'), section(1, 'Annex'), section(2, '1. Paid services')],
      }),
    );
    const [result] = await sync();
    expect(result.status).toBe('refused');
    expect(result.reason).toContain('#section-2');
    expect(await stored()).toEqual(before);
  });

  test('refuses to rename or reorder a section the row already publishes', async () => {
    await sync();
    const before = await stored();
    publish(
      document({
        sections: [section(0, 'Preamble'), section(1, '1. Paid services'), section(2, 'Annex')],
      }),
    );
    const [result] = await sync();
    expect(result.status).toBe('refused');
    expect(result.reason).toContain('#section-1');
    expect(await stored()).toEqual(before);
  });

  test('a refusal does not stop the next document', async () => {
    const other: LegalPageSpec = {
      file: 'other.cms.json',
      slug: 'legal-other',
      sectionCount: 1,
      anchors: {},
    };
    writeFileSync(
      path.join(folder, other.file),
      JSON.stringify({ ...document(), slug: other.slug, sections: [section(0, 'Only')] }),
    );
    publish(document({ sections: [section(0, 'Introduction')] }));
    const results = await syncLegalPages({ directory, specs: [spec, other], log: () => {} });
    expect(results.map((result) => result.status)).toEqual(['refused', 'created']);
  });

  test('a file whose slug is not the spec slug throws', async () => {
    publish(document({ slug: 'legal-other' }));
    await expect(sync()).rejects.toThrow('declares slug');
  });
});

describe('structureProblem', () => {
  test('allows a section appended after the published ones', () => {
    const grown: LegalPageSpec = { ...spec, sectionCount: 4 };
    const incoming = [...document().sections, section(3, 'Annex E')];
    expect(structureProblem(grown, incoming, document().sections)).toBeNull();
  });

  test('refuses dropping sections the row already has', () => {
    const shrunk: LegalPageSpec = { ...spec, sectionCount: 2, anchors: {} };
    expect(
      structureProblem(shrunk, document().sections.slice(0, 2), document().sections),
    ).toContain('drop');
  });
});

describe('the legal documents in the repository', () => {
  test.each([...LEGAL_PAGES])(
    '$file satisfies its pinned section count and anchors',
    async (shipped) => {
      const file = Bun.file(new URL(`../../content/legal/${shipped.file}`, import.meta.url));
      const content = (await file.json()) as ReturnType<typeof document>;
      expect(content.slug).toBe(shipped.slug);
      expect(structureProblem(shipped, content.sections, null)).toBeNull();
      expect(content.sections.map((entry, index) => entry.order === index)).not.toContain(false);
      expect(hashLegalContent(content).hash).toHaveLength(64);
    },
  );
});
