import { beforeAll, beforeEach, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { sql } from 'drizzle-orm'
import { db } from '../postgres.js'
import { newsroomPosts } from '../schema/index.js'
import { ensureApp } from '../../test/app.js'
import { resetDatabase } from '../../test/helpers.js'

const migration = readFileSync(new URL('./0036_mention_post_public_code.sql', import.meta.url), 'utf8')
const applyMigration = async () => {
  for (const statement of migration.split('--> statement-breakpoint')) {
    await db.execute(sql.raw(statement))
  }
}

const sentence =
  'All of this is open source and you can track progress or contribute on the [Mention GitHub repo](https://github.com/OxyHQ/Mention/issues).'
const content = ['Search, muting and trending all got better.', sentence, 'A paragraph an editor added since.'].join('\n\n')

const post = (slug: string) => ({
  title: 'Mention updates',
  slug,
  resume: 'Mention updates',
  description: 'Mention updates',
  content,
  tags: ['mention'],
  updatedAt: new Date(Date.now() - 60_000),
})

beforeAll(ensureApp)
beforeEach(resetDatabase)

test('says the code is public under the Breathe License, once, and touches nothing else', async () => {
  const [target, unrelated] = await db
    .insert(newsroomPosts)
    .values([post('mention-updates-search-muting-trending-february-2026'), post('unrelated')])
    .returning()

  await applyMigration()
  const rows = await db.select().from(newsroomPosts)
  expect(rows.find((row) => row.slug === 'unrelated')).toEqual(unrelated)

  const updated = rows.find((row) => row.slug === target.slug)!
  expect(updated.content).not.toContain('open source')
  expect(updated.content).toContain(
    'All of this code is public on GitHub under the Breathe License 1.0 and you can track progress or contribute on the [Mention GitHub repo](https://github.com/OxyHQ/Mention/issues).',
  )
  expect(updated.content).toContain('A paragraph an editor added since.')
  expect(updated.updatedAt.getTime()).toBeGreaterThan(target.updatedAt.getTime())

  await applyMigration()
  expect(await db.select().from(newsroomPosts)).toEqual(rows)
})
