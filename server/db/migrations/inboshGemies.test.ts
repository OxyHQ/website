import { beforeAll, beforeEach, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { asc, sql } from 'drizzle-orm'
import { db } from '../postgres.js'
import { categories, products } from '../schema/index.js'
import { ensureApp } from '../../test/app.js'
import { resetDatabase } from '../../test/helpers.js'

const migration = readFileSync(new URL('./0035_inbosh_gemies.sql', import.meta.url), 'utf8')
const applyMigration = async () => {
  for (const statement of migration.split('--> statement-breakpoint')) {
    await db.execute(sql.raw(statement))
  }
}
const catalogue = () => db.select().from(products).orderBy(asc(products.productId))

const inbox = {
  productId: 'inbox',
  name: 'Inbox by Oxy',
  tagline: 'Email app',
  description: 'Email app from Oxy',
  href: 'https://inbox.oxy.so/',
  brand: '#bf40ed',
  mark: 'I',
  updatedAt: new Date(Date.now() - 60_000),
}

beforeAll(ensureApp)
beforeEach(resetDatabase)

test('renames the mail product to Inbosh and adds Gemies, once', async () => {
  await db.insert(categories).values({ slug: 'apps', label: 'Apps', scope: 'apps' })
  await db.insert(products).values([
    inbox,
    { ...inbox, productId: 'mercaria', name: 'Mercaria', landingUrl: '/marketplace' },
  ])

  await applyMigration()
  const rows = await catalogue()
  const [gemies, renamed] = rows.filter((row) => row.productId !== 'mercaria')
  expect(rows.find((row) => row.productId === 'mercaria')?.landingUrl).toBe('/mercaria')
  expect(renamed.name).toBe('Inbosh by Oxy')
  expect(renamed.description).toStartWith('Inbosh by Oxy is an email app')
  expect(renamed.tagline).toBe('Email app')
  expect(gemies).toMatchObject({ productId: 'gemies', name: 'Gemies', href: 'https://gemies.ai/' })
  expect(gemies.category).not.toBeNull()

  await applyMigration()
  expect(await catalogue()).toEqual(rows)
})

test('keeps copy an editor has reworded', async () => {
  await db.insert(products).values({ ...inbox, name: 'Mail', description: 'Our mail app.' })

  await applyMigration()
  const renamed = (await catalogue()).find((row) => row.productId === 'inbox')
  expect(renamed).toMatchObject({ name: 'Mail', description: 'Our mail app.' })
})
