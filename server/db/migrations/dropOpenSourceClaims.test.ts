import { beforeAll, beforeEach, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { sql } from 'drizzle-orm'
import { db } from '../postgres.js'
import { newsroomPosts, pages, translations } from '../schema/index.js'
import { ensureApp } from '../../test/app.js'
import { resetDatabase } from '../../test/helpers.js'

const migration = readFileSync(new URL('./0040_drop_open_source_claims.sql', import.meta.url), 'utf8')
const applyMigration = async () => {
  for (const statement of migration.split('--> statement-breakpoint')) {
    await db.execute(sql.raw(statement))
  }
}

const page = (slug: string, description: string) => ({
  slug,
  title: slug,
  description,
  updatedAt: new Date(Date.now() - 60_000),
})
const claim =
  "News, product updates, research and stories from Oxy, an open-source ecosystem of apps and tools built around privacy and people's control."
const sentence =
  "The extension also integrates with VS Code's chat. It's open source under the MIT license, and you can find it on [GitHub](https://github.com/OxyHQ/codea-ai-extension)."
const post = (slug: string, content: string) => ({
  title: slug,
  slug,
  resume: slug,
  description: slug,
  content,
  tags: [],
  updatedAt: new Date(Date.now() - 60_000),
})

beforeAll(ensureApp)
beforeEach(resetDatabase)

test('the /newsroom page stops calling Oxy an open-source ecosystem, and nothing else changes', async () => {
  const [target, other] = await db
    .insert(pages)
    .values([page('newsroom', claim), page('about', claim)])
    .returning()

  await applyMigration()
  const rows = await db.select().from(pages)
  const updated = rows.find((row) => row.slug === 'newsroom')!
  expect(updated.description).toBe(
    "News, product updates, research and stories from Oxy, an ecosystem of apps and tools built around privacy and people's control.",
  )
  expect(updated.updatedAt.getTime()).toBeGreaterThan(target.updatedAt.getTime())
  expect(rows.find((row) => row.slug === 'about')).toEqual(other)

  await applyMigration()
  expect(await db.select().from(pages)).toEqual(rows)
})

test('the Alia introduction says the code is public under the MIT license, and an editor’s text stays', async () => {
  const content = `${sentence}\n\nA paragraph an editor added since.`
  await db
    .insert(newsroomPosts)
    .values([post('introducing-alia-oxy-ai-assistant', content), post('unrelated', content)])

  await applyMigration()
  const rows = await db.select().from(newsroomPosts)
  const updated = rows.find((row) => row.slug === 'introducing-alia-oxy-ai-assistant')!
  expect(updated.content).not.toContain('open source')
  expect(updated.content).toContain(
    'Its code is public under the MIT license, and you can find it on [GitHub]',
  )
  expect(updated.content).toContain('A paragraph an editor added since.')
  expect(rows.find((row) => row.slug === 'unrelated')!.content).toBe(content)

  await applyMigration()
  expect(await db.select().from(newsroomPosts)).toEqual(rows)
})

test('a translation row that carries the phrase is corrected too', async () => {
  const [target] = await db.insert(pages).values(page('newsroom', claim)).returning()
  await db.insert(translations).values({
    _id: 'aaaaaaaaaaaaaaaaaaaaaaaa',
    locale: 'es',
    collectionName: 'pages',
    documentId: target._id,
    fields: { description: claim },
  })

  await applyMigration()
  const [row] = await db.select().from(translations)
  expect(JSON.stringify(row.fields)).not.toContain('open-source')
  expect(JSON.stringify(row.fields)).toContain('an ecosystem of apps and tools')
})
