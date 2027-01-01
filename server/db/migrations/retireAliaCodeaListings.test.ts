import { beforeAll, beforeEach, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { sql } from 'drizzle-orm'
import { db } from '../postgres.js'
import { footers, media, navigationDropdowns, pages, products, seoEntries, trackedRepos } from '../schema/index.js'
import { ensureApp } from '../../test/app.js'
import { resetDatabase } from '../../test/helpers.js'

const migration = readFileSync(
  new URL('./0038_retire_alia_codea_listings.sql', import.meta.url),
  'utf8',
)
const applyMigration = async () => {
  for (const statement of migration.split('--> statement-breakpoint')) {
    await db.execute(sql.raw(statement))
  }
}

const product = (productId: string, overrides: Partial<typeof products.$inferInsert> = {}) => ({
  productId,
  name: productId,
  href: `https://${productId}.example/`,
  brand: '#7c3aed',
  mark: 'A',
  updatedAt: new Date(Date.now() - 60_000),
  ...overrides,
})

beforeAll(ensureApp)
beforeEach(resetDatabase)

test('takes the retired products off every listing, keeps the rows and leaves the rest alone', async () => {
  await db.insert(products).values([
    product('alia', { healthUrl: 'https://api.gemies.ai/health/ready' }),
    product('codea'),
    product('codex-extension', { showInNav: false }),
    product('mention'),
    product('gemies', { showOnStatus: false }),
  ])

  await applyMigration()
  const rows = await db.select().from(products)
  const byId = new Map(rows.map((row) => [row.productId, row]))

  for (const id of ['alia', 'codea', 'codex-extension']) {
    expect(byId.get(id)).toMatchObject({
      showOnProducts: false,
      showOnStatus: false,
      showInNav: false,
    })
  }
  expect(byId.get('alia')?.healthUrl).toBe('https://api.gemies.ai/health/ready')
  expect(byId.get('mention')).toMatchObject({ showOnProducts: true, showOnStatus: true, showInNav: true })
  // Alia's readiness URL is the Gemies backend's: the service stays on the board as Gemies.
  expect(byId.get('gemies')).toMatchObject({
    healthUrl: 'https://api.gemies.ai/health/ready',
    showOnStatus: true,
  })

  await applyMigration()
  expect(await db.select().from(products)).toEqual(rows)
})

test('stops the Gemies description naming Alia, unless an editor reworded it', async () => {
  await db.insert(products).values([
    product('gemies', {
      description:
        'Gemies are AI teammates you shape, and Alia is one of them. Each Gemie has its own Oxy account and memory.',
    }),
  ])
  await applyMigration()
  expect((await db.select().from(products))[0].description).toBe(
    'Gemies are AI teammates you shape. Each Gemie has its own Oxy account and memory.',
  )

  await db.update(products).set({ description: 'Our own words, and Alia is one of them.' })
  await applyMigration()
  expect((await db.select().from(products))[0].description).toBe('Our own words, and Alia is one of them.')
})

test('names Gemies in Kaana’s copy, leaving the rest of it alone', async () => {
  await db.insert(products).values(
    product('kaana', {
      description:
        'The data plane that serves AI model inference to Alia and every other Oxy app, and that external customers buy inference from.',
    }),
  )
  await applyMigration()
  expect((await db.select().from(products))[0].description).toBe(
    'The data plane that serves AI model inference to Gemies and every other Oxy app, and that external customers buy inference from.',
  )
})

test('points the Oxy AI row, made from Alia’s, at its own page', async () => {
  const [logo] = await db
    .insert(media)
    .values({ url: 'https://cloud.example/alia.png', filename: 'alia.png', mimeType: 'image/png', oxyFileId: 'file-1' })
    .returning()
  await db.insert(products).values([
    product('oxy-ai', { href: 'https://alia.onl', logo: logo._id, brand: '#fab8ff', mark: 'A' }),
    product('mention', { href: 'https://alia.onl' }),
  ])

  await applyMigration()
  const rows = await db.select().from(products)
  expect(rows.find((row) => row.productId === 'oxy-ai')).toMatchObject({
    href: '/ai',
    logo: null,
    brand: '#dc2626',
    mark: 'O',
  })
  // Another row naming the same host is not the Oxy AI row's to change.
  expect(rows.find((row) => row.productId === 'mention')?.href).toBe('https://alia.onl')
  expect(await db.select().from(media)).toHaveLength(1)

  const before = await db.select().from(products)
  await applyMigration()
  expect(await db.select().from(products)).toEqual(before)
})

test('renames Alia in the Acceptable Use Policy’s list of products and nothing else in the document', async () => {
  const sections = [
    {
      type: 'text',
      heading: 'Scope',
      content:
        '<p>These rules apply to Oxy\'s apps and services, including Mention, Allo, Homiio, Noted, Moovo, Oxy Mail, Alia and Console, and for anything built on them.</p>',
      order: 1,
    },
    { type: 'text', heading: 'Other', content: '<p>Alia’s memory is described elsewhere.</p>', order: 2 },
  ]
  await db.insert(pages).values([
    { slug: 'legal-aup', title: 'Acceptable Use Policy', sections },
    { slug: 'legal-llms', title: 'LLMs', sections },
  ])

  await applyMigration()
  const rows = await db.select().from(pages)
  const aup = rows.find((row) => row.slug === 'legal-aup')!
  expect(aup.sections[0].content).toContain('Oxy Mail, Gemies and Console')
  expect(aup.sections[1]).toEqual(sections[1])
  expect(rows.find((row) => row.slug === 'legal-llms')?.sections).toEqual(sections)

  const before = await db.select().from(pages)
  await applyMigration()
  expect(await db.select().from(pages)).toEqual(before)
})

test('keeps a Gemies health URL an editor has set', async () => {
  await db.insert(products).values(
    product('gemies', { healthUrl: 'https://status.example/gemies', showOnStatus: false }),
  )
  await applyMigration()
  const [gemies] = await db.select().from(products)
  expect(gemies).toMatchObject({ healthUrl: 'https://status.example/gemies', showOnStatus: false })
})

test('drops only the links to retired pages from the stored footer and navigation', async () => {
  await db.insert(footers).values({
    columns: [
      {
        title: 'Apps',
        links: [
          { label: 'Mention', href: '/mention' },
          { label: 'Alia', href: 'https://alia.onl/', isExternal: true },
          { label: 'Codea', href: '/codea' },
          { label: 'Gemies', href: 'https://gemies.ai/', isExternal: true },
          { label: 'Alias', href: '/alias-of-something' },
        ],
      },
      { title: 'Company', links: [{ label: 'About', href: '/company' }] },
      { title: 'Loose' },
    ],
    socialLinks: [],
  })
  await db.insert(navigationDropdowns).values({
    label: 'Products',
    kind: 'manual',
    items: [
      { title: 'Alia', href: 'https://alia.onl/' },
      { title: 'Alia Models', href: '/ai#alia-models' },
      { title: 'Codea for VS Code', href: '/codea/extension' },
      { title: 'Oxy AI', href: '/ai' },
    ],
  })

  await applyMigration()
  const [footer] = await db.select().from(footers)
  expect(footer.columns).toEqual([
    {
      title: 'Apps',
      links: [
        { label: 'Mention', href: '/mention' },
        { label: 'Gemies', href: 'https://gemies.ai/', isExternal: true },
        { label: 'Alias', href: '/alias-of-something' },
      ],
    },
    { title: 'Company', links: [{ label: 'About', href: '/company' }] },
    { title: 'Loose' },
  ])
  const [dropdown] = await db.select().from(navigationDropdowns)
  expect(dropdown.items).toEqual([{ title: 'Oxy AI', href: '/ai' }])

  const before = await db.select().from(footers)
  await applyMigration()
  expect(await db.select().from(footers)).toEqual(before)
})

test('removes the retired pages’ search metadata and CMS page, and stops the feature board on archived repos', async () => {
  await db.insert(seoEntries).values([
    { brand: 'oxy', path: '/codea', title: 'Codea' },
    { brand: 'oxy', path: '/apps/alia', title: 'Alia' },
    { brand: 'oxy', path: '/apps/allo', title: 'Allo' },
    { brand: 'oxy', path: '/alias', title: 'Not a retired page' },
  ])
  await db.insert(pages).values([
    { slug: 'codea', title: 'Codea' },
    { slug: 'ai', title: 'Oxy AI' },
  ])
  await db.insert(trackedRepos).values([
    { owner: 'OxyHQ', repo: 'Alia', displayName: 'Alia', featureBoard: true, acceptsProposals: true },
    { owner: 'OxyHQ', repo: 'Mention', displayName: 'Mention', featureBoard: true, acceptsProposals: true },
  ])

  await applyMigration()
  expect((await db.select().from(seoEntries)).map((row) => row.path).sort()).toEqual(['/alias', '/apps/allo'])
  expect((await db.select().from(pages)).map((row) => row.slug)).toEqual(['ai'])
  const repos = await db.select().from(trackedRepos)
  expect(repos.find((row) => row.repo === 'Alia')).toMatchObject({ featureBoard: false, acceptsProposals: false, active: true })
  expect(repos.find((row) => row.repo === 'Mention')).toMatchObject({ featureBoard: true, acceptsProposals: true })
})
