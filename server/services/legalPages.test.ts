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
  resolveLegalSpec,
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

describe('the CrowdSource legal documents', () => {
  const crowdsource = [
    { slug: 'crowdsource-terms', title: 'CrowdSource Terms of Use — User & Juror Terms' },
    { slug: 'crowdsource-privacy', title: 'CrowdSource Privacy Notice' },
    {
      slug: 'crowdsource-api',
      title: 'CrowdSource API Terms and Data Processing Agreement (Template)',
    },
    {
      slug: 'crowdsource-integrators',
      title: 'CrowdSource reputation — legal rules for integrators',
    },
    { slug: 'crowdsource-catalog', title: 'Points Catalog — Legal Rules' },
    { slug: 'crowdsource-council', title: 'Council Collaboration Agreement (Template)' },
  ];

  test('each document is synced at boot under legal-<path>', () => {
    for (const { slug } of crowdsource) {
      expect(LEGAL_PAGES.find((page) => page.slug === `legal-${slug}`)).toMatchObject({
        file: `${slug}.cms.json`,
        anchors: {},
      });
    }
  });

  test.each(crowdsource)(
    '$slug has a title, a heading on every section and content',
    async ({ slug, title }) => {
      const content = (await Bun.file(
        new URL(`../../content/legal/${slug}.cms.json`, import.meta.url),
      ).json()) as ReturnType<typeof document>;
      expect(content.slug).toBe(`legal-${slug}`);
      expect(content.title).toBe(title);
      for (const entry of content.sections) {
        expect(entry.heading.trim()).not.toBe('');
        expect(entry.content.trim()).not.toBe('');
        expect(entry.content).not.toMatch(/<script|<img|onerror=/i);
      }
    },
  );

  test('the public contact and legal entity stay as published', async () => {
    for (const { slug } of crowdsource) {
      const raw = await Bun.file(
        new URL(`../../content/legal/${slug}.cms.json`, import.meta.url),
      ).text();
      expect(raw).toContain('legal@oxy.so');
    }
    const terms = await Bun.file(
      new URL('../../content/legal/crowdsource-terms.cms.json', import.meta.url),
    ).text();
    expect(terms).toContain('Oxy Platforms, Inc.');
    expect(terms).toContain('2810 N Church St, STE 91894, Wilmington, DE 19802, USA');
  });
});

describe('resolveLegalSpec', () => {
  test('a pinned slug keeps its spec, with or without a file', () => {
    const pinned = LEGAL_PAGES[0];
    expect(resolveLegalSpec({ slug: pinned.slug })).toBe(pinned);
    const moved = resolveLegalSpec({ slug: pinned.slug, file: 'elsewhere.json' });
    expect(moved.sectionCount).toBe(pinned.sectionCount);
    expect(moved.anchors).toEqual(pinned.anchors);
    expect(moved.file).toMatch(/^file:\/\/\/.*elsewhere\.json$/);
  });

  test('another page is specced from its own file and syncs through the same guards', async () => {
    const file = path.join(folder, 'adhoc.cms.json');
    writeFileSync(file, JSON.stringify(document({ slug: 'legal-adhoc' })));
    const adhoc = resolveLegalSpec({ file });
    expect(adhoc).toMatchObject({ slug: 'legal-adhoc', sectionCount: 3, anchors: {} });

    const log = () => {};
    expect((await syncLegalPages({ specs: [adhoc], log }))[0].status).toBe('created');
    expect((await syncLegalPages({ specs: [adhoc], log }))[0].status).toBe('unchanged');
    expect((await syncLegalPages({ specs: [adhoc], log, dryRun: true }))[0].dryRun).toBe(true);
  });

  test('an unknown slug without a file is an error', () => {
    expect(() => resolveLegalSpec({ slug: 'legal-nope' })).toThrow('pass --file');
  });
});

describe('the Terms clauses of the unified document', () => {
  const clause = async (index: number, start: string) => {
    const terms = (await Bun.file(
      new URL('../../content/legal/terms.cms.json', import.meta.url),
    ).json()) as ReturnType<typeof document>;
    const html = String(terms.sections[index].content);
    const from = html.indexOf(`<p>${start}`);
    expect(from).toBeGreaterThan(-1);
    return html.slice(from, html.indexOf('</p>', from));
  };

  test('A4.3 sits in Annex A after A4.2, before A5, with no heading of its own', async () => {
    const annexA = String(
      (
        (await Bun.file(new URL('../../content/legal/terms.cms.json', import.meta.url)).json()) as {
          sections: { content: string }[];
        }
      ).sections[23].content,
    );
    expect(annexA).toMatch(
      /<p>A4\.2 .*?<\/p><p>A4\.3 <strong>Informational boxes\.<\/strong> .*?<\/p><h3>A5\. /,
    );
    expect(await clause(23, 'A4.3')).toContain(
      "do not change the visibility or ranking of users' posts",
    );
  });

  test('B4.1A sits in Annex B between B4.1 and B4.2', async () => {
    const annexB = String(
      (
        (await Bun.file(new URL('../../content/legal/terms.cms.json', import.meta.url)).json()) as {
          sections: { content: string }[];
        }
      ).sections[24].content,
    );
    expect(annexB).toMatch(/<p>B4\.1 .*?<\/p><p>B4\.1A .*?<\/p><p>B4\.2 /);
    expect(await clause(24, 'B4.1A')).toContain('Oxy never holds it');
  });

  test('D6.3 follows D6.2 in Annex D and states the allowance', async () => {
    const text = await clause(25, 'D6.3');
    expect(text).toContain('Business Boost allowance');
    expect(text).toContain(
      "which the organisation's Mention accounts can spend on the posts they choose",
    );
    expect(text).toContain('US$50');
    expect(text).toContain('Mention does not add a label to boosted posts');
    expect(text).not.toContain('sponsored placement or paid Boost');
  });
});
