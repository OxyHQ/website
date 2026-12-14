import { beforeAll, beforeEach, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { and, eq, sql } from 'drizzle-orm'
import { db } from '../postgres.js'
import { newsroomPosts, translations } from '../schema/index.js'
import { applyTranslation } from '../../utils/applyTranslation.js'
import { attachTranslatedLocales } from '../../services/newsroom.js'
import { validateFields } from '../../services/translations.js'
import { ensureApp } from '../../test/app.js'
import { resetDatabase } from '../../test/helpers.js'

const migration = readFileSync(new URL('./0037_mention_post_translations.sql', import.meta.url), 'utf8')
const applyMigration = async () => {
  for (const statement of migration.split('--> statement-breakpoint')) {
    await db.execute(sql.raw(statement))
  }
}

const SLUG = 'mention-updates-search-muting-trending-february-2026'
const english = [
  'Big week for **Mention**.',
  '```article-table\n{\n  "caption": "The February release in two workstreams",\n  "columns": ["Area", "What shipped"],\n  "rows": [["Product", "Search"], ["Engineering", "Types"]],\n  "width": "wide"\n}\n```',
  '## New Features',
  '**Advanced search with filters** (#95): Search.',
  '**User muting** (#96): Mute.',
  '**Post reporting system** (#97): Report.',
  '**Trending topics** (#98): Trends.',
  '**Missing post actions** (#91): Actions.',
  '**Image optimization service** (#92): Images.',
  '## Code Quality Improvements',
  '**TypeScript strictness** (#99): Types.',
  '**Frontend logging** (#100): Logs.',
  '**Backend error context** (#101): Errors.',
  "## What's Next",
  'All of this code is public on GitHub under the Breathe License 1.0 and you can track progress on the [Mention GitHub repo](https://github.com/OxyHQ/Mention/issues).',
].join('\n\n')

const post = (slug: string) => ({
  title: 'Mention Gets Smarter',
  slug,
  resume: 'A roundup.',
  description: 'A roundup of features.',
  content: english,
  imageAlt: 'Mention product updates for February 2026',
  tags: ['mention'],
})

beforeAll(ensureApp)
beforeEach(resetDatabase)

const rowsFor = (documentId: string) =>
  db
    .select()
    .from(translations)
    .where(and(eq(translations.collectionName, 'newsroom'), eq(translations.documentId, documentId)))

test('gives the post a Spanish and a Catalan version the API serves, and touches nothing else', async () => {
  const [target, unrelated] = await db
    .insert(newsroomPosts)
    .values([post(SLUG), post('unrelated')])
    .returning()

  await applyMigration()

  expect(await db.select().from(newsroomPosts)).toEqual(expect.arrayContaining([target, unrelated]))
  expect(await rowsFor(unrelated._id)).toEqual([])
  const rows = await rowsFor(target._id)
  expect(rows.map((row) => row.locale).sort()).toEqual(['ca', 'es'])

  for (const row of rows) {
    expect(row._id).toMatch(/^[0-9a-f]{24}$/)
    // The fields are ones a translation may carry, so the CMS and the MCP accept this row.
    validateFields('newsroom', row.fields)

    const served = applyTranslation(target as unknown as Record<string, unknown>, row) as typeof target
    for (const field of ['title', 'resume', 'description', 'imageAlt', 'content'] as const) {
      expect(served[field], `${row.locale}.${field}`).not.toBe(target[field])
    }
    // Same article, same shape: every section, issue number, link and table survives.
    const headings = (text: string) => text.split('\n').filter((line) => line.startsWith('## ')).length
    expect(headings(served.content)).toBe(headings(english))
    expect(served.content.match(/\(#\d+\)/g)).toEqual(english.match(/\(#\d+\)/g))
    expect(served.content).toContain('(https://github.com/OxyHQ/Mention/issues)')
    expect(served.content).toContain('Breathe License 1.0')
    const table = /```article-table\n([\s\S]*?)\n```/.exec(served.content)
    expect(Object.keys(JSON.parse(table![1]!))).toEqual(['caption', 'columns', 'rows', 'width'])
    expect(served.content).not.toMatch(/open[- ]source|ad-free|no ads|sin anuncios|sense anuncis/i)
  }

  const [withLocales] = await attachTranslatedLocales([{ ...target }])
  expect(withLocales?.translatedLocales).toEqual(['ca', 'es'])
})

test('keeps a translation an editor already wrote, and a rerun adds nothing', async () => {
  const [target] = await db.insert(newsroomPosts).values(post(SLUG)).returning()
  await db.insert(translations).values({
    locale: 'es',
    collectionName: 'newsroom',
    documentId: target._id,
    fields: { title: 'Título del editor', content: 'Cuerpo del editor' },
  })

  await applyMigration()
  const first = await rowsFor(target._id)
  expect(first.find((row) => row.locale === 'es')?.fields).toEqual({
    title: 'Título del editor',
    content: 'Cuerpo del editor',
  })
  expect(first.map((row) => row.locale).sort()).toEqual(['ca', 'es'])

  await applyMigration()
  expect(await rowsFor(target._id)).toEqual(first)
})

test('does nothing where the post does not exist', async () => {
  await applyMigration()
  expect(await db.select().from(translations)).toEqual([])
})

test('a locale counts as translated only when the row carries the article title', async () => {
  const [translated, imageOnly, none] = await db
    .insert(newsroomPosts)
    .values([post('a'), post('b'), post('c')])
    .returning()
  await db.insert(translations).values([
    { locale: 'es', collectionName: 'newsroom', documentId: translated._id, fields: { title: 'Hola' } },
    { locale: 'ca', collectionName: 'newsroom', documentId: translated._id, fields: { title: 'Hola' } },
    { locale: 'es', collectionName: 'newsroom', documentId: imageOnly._id, fields: { imageAlt: 'Una imagen' } },
    { locale: 'es', collectionName: 'pages', documentId: none._id, fields: { title: 'Otra colección' } },
  ])

  const result = await attachTranslatedLocales([{ ...translated }, { ...imageOnly }, { ...none }])
  expect(result.map((entry) => entry.translatedLocales)).toEqual([['ca', 'es'], [], []])
  expect(await attachTranslatedLocales([])).toEqual([])
})
