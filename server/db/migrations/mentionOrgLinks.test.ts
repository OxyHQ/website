import { beforeAll, beforeEach, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { sql } from 'drizzle-orm'
import { db } from '../postgres.js'
import { newsroomPosts, products } from '../schema/index.js'
import { ensureApp } from '../../test/app.js'
import { resetDatabase } from '../../test/helpers.js'

const migration = readFileSync(new URL('./0033_mention_org_links.sql', import.meta.url), 'utf8')
const applyMigration = async () => {
  for (const statement of migration.split('--> statement-breakpoint')) {
    await db.execute(sql.raw(statement))
  }
}
const updatedAt = new Date(Date.now() - 60_000)
const product = (productId: string, href: string) => ({
  productId,
  name: 'Mention',
  href,
  brand: '#0ea5e9',
  mark: 'M',
  updatedAt,
})
const post = (slug: string, content: string) => ({ title: slug, slug, content, updatedAt })

beforeAll(ensureApp)
beforeEach(resetDatabase)

test("repoints Mention's product link from mention.earth to mention.org and nothing else", async () => {
  const [mention, unrelated] = await db.insert(products).values([
    product('mention', 'https://mention.earth'),
    // Another row naming the old host is not Mention's to change.
    product('unrelated', 'https://mention.earth'),
  ]).returning()

  await applyMigration()
  const rows = await db.select().from(products)
  expect(rows).toHaveLength(2)
  expect(rows.find(row => row.productId === 'unrelated')).toEqual(unrelated)
  const repointed = rows.find(row => row.productId === 'mention')!
  expect(repointed).toEqual({ ...mention, href: 'https://mention.org', updatedAt: repointed.updatedAt })
  expect(repointed.updatedAt.getTime()).toBeGreaterThan(mention.updatedAt.getTime())

  await applyMigration()
  expect(await db.select().from(products)).toEqual(rows)
})

test('keeps a product link an editor has set since', async () => {
  const [edited] = await db.insert(products)
    .values(product('mention', 'https://mention.earth.example/'))
    .returning()
  await applyMigration()
  expect(await db.select().from(products)).toEqual([edited])
})

test('rewrites the apex link in the two announcements and nothing else', async () => {
  const link = '[mention.earth](https://mention.earth)'
  const subdomain = '[agora.mention.earth](https://agora.mention.earth)'
  const content = `At ${link} and ${subdomain}.`
  const [fediverse, rooms, unrelated] = await db.insert(newsroomPosts).values([
    post('mention-joins-the-fediverse', content),
    post('introducing-rooms-live-audio-on-mention', content),
    // A post this change did not read may name the old host on purpose.
    post('unrelated', content),
  ]).returning()

  await applyMigration()
  const rows = await db.select().from(newsroomPosts)
  for (const before of [fediverse!, rooms!]) {
    const after = rows.find(row => row._id === before._id)!
    expect(after).toEqual({
      ...before,
      content: `At [mention.org](https://mention.org) and ${subdomain}.`,
      updatedAt: after.updatedAt,
    })
  }
  expect(rows.find(row => row._id === unrelated!._id)).toEqual(unrelated)

  await applyMigration()
  expect(await db.select().from(newsroomPosts)).toEqual(rows)
})
