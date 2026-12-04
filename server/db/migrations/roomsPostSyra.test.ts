import { beforeAll, beforeEach, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { sql } from 'drizzle-orm'
import { db } from '../postgres.js'
import { newsroomPosts } from '../schema/index.js'
import { ensureApp } from '../../test/app.js'
import { resetDatabase } from '../../test/helpers.js'

const migration = readFileSync(new URL('./0032_rooms_post_syra.sql', import.meta.url), 'utf8')
const applyMigration = async () => {
  for (const statement of migration.split('--> statement-breakpoint')) {
    await db.execute(sql.raw(statement))
  }
}

// The passages of the published post that named the old app or the stores.
const resume =
  'Rooms is live audio built into Mention — and like Messenger with Facebook, it also has its own standalone app: Agora at agora.mention.earth.'
const content = [
  'Rooms is a core part of the Mention experience, and it also has its own standalone app — **Agora**, available at [agora.mention.earth](https://agora.mention.earth).',
  'Think of it as your own town hall — all inside Mention, or through the dedicated Agora app.',
  'A Room is a live audio room hosted by a Mention or Agora user.',
  '## Cross-Platform from Day One',
  'Rooms works on **web, iOS, and Android** from launch — whether you use it inside Mention or through the standalone Agora app. The LiveKit client SDK handles platform differences:',
  '- **iOS and Android** — Uses `@livekit/react-native`.',
  '## Agora: Rooms With Its Own Front Door',
  'Just as Messenger lives inside Facebook and as its own standalone app, Rooms is built into Mention and also exists as **Agora** — a dedicated app at [agora.mention.earth](https://agora.mention.earth). Same infrastructure, same rooms, same community. Whether you open Rooms inside Mention or launch Agora directly, you are in the same ecosystem. Agora simply gives Rooms a focused experience built entirely around live audio, for users who want to jump straight in.',
  'Rooms is available today inside **Mention** at [mention.earth](https://mention.earth) and as the standalone **Agora** app at [agora.mention.earth](https://agora.mention.earth).',
  'A paragraph an editor added since.',
].join('\n\n')

const post = (slug: string) => ({
  title: 'Introducing Rooms: Live Audio on Mention',
  slug,
  resume,
  description: `${resume} This is the single largest feature ever shipped for Mention.`,
  content,
  tags: ['mention', 'rooms', 'agora'],
  updatedAt: new Date(Date.now() - 60_000),
})

beforeAll(ensureApp)
beforeEach(resetDatabase)

test('renames the live audio app to Syra and drops the mobile launch claim, once', async () => {
  const [rooms, unrelated] = await db.insert(newsroomPosts).values([
    post('introducing-rooms-live-audio-on-mention'),
    post('unrelated'),
  ]).returning()

  await applyMigration()
  const rows = await db.select().from(newsroomPosts)
  expect(rows.find(row => row.slug === 'unrelated')).toEqual(unrelated)

  const updated = rows.find(row => row.slug === rooms.slug)!
  const copy = [updated.resume, updated.description, updated.content, ...updated.tags].join('\n')
  expect(copy).not.toMatch(/agora/i)
  expect(copy).not.toContain('web, iOS, and Android')
  expect(updated.resume).toContain('Syra at syra.fm')
  expect(updated.content).toStartWith('*Updated December 2026: live audio is now Syra')
  expect(updated.content).toContain("Mention's mobile apps are coming soon.")
  expect(updated.content).toContain('https://oxy.so/apps/syra/')
  expect(updated.content).toContain('A paragraph an editor added since.')
  expect(updated.tags).toEqual(['mention', 'rooms', 'syra'])
  expect(updated.updatedAt.getTime()).toBeGreaterThan(rooms.updatedAt.getTime())

  await applyMigration()
  expect(await db.select().from(newsroomPosts)).toEqual(rows)
})
