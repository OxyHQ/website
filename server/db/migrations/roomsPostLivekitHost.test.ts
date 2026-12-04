import { beforeAll, beforeEach, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { sql } from 'drizzle-orm'
import { db } from '../postgres.js'
import { newsroomPosts } from '../schema/index.js'
import { ensureApp } from '../../test/app.js'
import { resetDatabase } from '../../test/helpers.js'

const migration = readFileSync(new URL('./0034_rooms_post_livekit_host.sql', import.meta.url), 'utf8')
const applyMigration = () => db.execute(sql.raw(migration))

const content = 'A droplet at [livekit.mention.earth](https://livekit.mention.earth). An editor added this.'
const post = (slug: string) => ({
  title: slug,
  slug,
  content,
  updatedAt: new Date(Date.now() - 60_000),
})

beforeAll(ensureApp)
beforeEach(resetDatabase)

test('moves the LiveKit link in the Rooms post to livekit.oxy.so and nothing else', async () => {
  const [rooms, unrelated] = await db.insert(newsroomPosts).values([
    post('introducing-rooms-live-audio-on-mention'),
    post('unrelated'),
  ]).returning()

  await applyMigration()
  const rows = await db.select().from(newsroomPosts)
  expect(rows.find(row => row._id === unrelated!._id)).toEqual(unrelated)
  const updated = rows.find(row => row._id === rooms!._id)!
  expect(updated).toEqual({
    ...rooms,
    content: 'A droplet at [livekit.oxy.so](https://livekit.oxy.so). An editor added this.',
    updatedAt: updated.updatedAt,
  })
  expect(updated.updatedAt.getTime()).toBeGreaterThan(rooms!.updatedAt.getTime())

  await applyMigration()
  expect(await db.select().from(newsroomPosts)).toEqual(rows)
})
