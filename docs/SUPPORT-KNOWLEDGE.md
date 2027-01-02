# Support knowledge feed

What Oxy's support assistant knows about Oxy. The assistant is Gemies' support
agent ("Oxana"); Gemies' API indexes this feed, so a visitor
can ask it anything about Oxy, not only what the help centre happens to cover.

## The contract

Public, unauthenticated, `GET` only, server to server (no CORS headers). Under
the API prefix, so the host is `https://website-api.oxy.so`. Both endpoints send
`Cache-Control: public, max-age=30, s-maxage=30` and carry their own rate limit
(120 requests a minute per address: the global limiter exempts reads).

| Endpoint | Answers |
|---|---|
| `GET /api/support/knowledge/version` | `{ "version": "<32 hex chars>" }` |
| `GET /api/support/knowledge?locale=es&page=1&limit=100` | `{ version, locale, page, pages, total, documents[] }` |

`locale` is one of `ar bn ca de en es fr hi id it ja ko pt ru zh`; anything else
is `en`. `limit` is at most 100 (the default). Documents come in a stable order:
`kind`, then `id`, both alphabetical, so `core` comes first.

A document:

```jsonc
{
  "id": "newsroom:the-oxy-founding-charter", // core:oxy | help:<slug> | newsroom:<slug> | page:<slug> | product:<slug> | legal:<slug>
  "kind": "newsroom",          // core | help | newsroom | page | product | legal
  "title": "…",
  "summary": "…",              // at most 500 characters
  "content": "…",              // plain text, at most 12,000 characters
  "url": "https://oxy.so/newsroom/the-oxy-founding-charter/", // canonical, trailing slash, under /<locale>/ unless English
  "tags": ["…"],               // at most 12
  "locale": "en",              // the language the text is ACTUALLY in
  "updatedAt": "2026-12-16T00:00:00.000Z"
}
```

`locale` is the language of the text, not the one asked for. Where the site has
no translation the document is served in English, `locale: "en"`, at its English
address; every locale lists the same documents.

**Every `url` is a page the site serves**, in the language of the document (see
"Every address is a page" below): a row the site has no page for is not a
document, so the feed never sends an assistant to a 404.

## Guarantees

- **Published and public only.** The help centre's articles, posts with
  `status = published` (the filter the public routes apply), products shown in the
  catalogue (`showOnProducts`), the public CMS pages and legal documents. No
  draft, no admin-only or private content, no user data. Like the site's own
  routes, it does not filter on a future `publishedAt`: the public list and post
  page do not either.
- **No index to go stale.** Every request reads the live tables, so unpublishing
  or deleting a row removes its document from both endpoints at once (the cache
  headers above are the only delay, for a shared cache). The one in-process cache
  is the text built for one `version:locale`, and the version is recomputed from
  the rows on every request.
- **`version` changes when any published document is added, changed or removed in
  any locale.** It is a SHA-256 over the sorted `kind:id:updatedAt` of every
  published row, a digest of each translated collection, the core's revision, a
  hash of the MDX files (a deploy) and the locales that have pages (their
  documents change address when one gains or loses them). It reads two columns per
  row and never a body.
- **Plain text.** Markdown, MDX, JSX and HTML are reduced to prose
  (`server/services/supportKnowledgeText.ts`); an `article-*` block keeps its
  words. A numbered heading keeps its number.

## Where the documents come from

| Kind | Source | Address |
|---|---|---|
| `core` | `server/data/supportKnowledgeCore*.ts`: the curated core (below) | the page about it |
| `help` | `src/content/help/**/*.mdx`: the help centre the site serves, with `.es.mdx` copies. Published `help_articles` rows are documents too: each is a server-rendered page at `/help/<slug>/` (one lowercase-hyphen segment; a row with any other slug, a draft, or a slug a file already has is not a document); a translation counts only with a title and a body | `/help/<slug>/` |
| `newsroom` | `newsroom_posts`, published | `/newsroom/<slug>/` |
| `page` | `src/content/company/*.mdx` (manifesto, charter, influence, business, approach) and the CMS `pages` rows in `PAGE_PATHS` | the page |
| `product` | `products` rows shown in the catalogue, except the retired assistants (`alia`, `codea`, `codex-extension`) | its own page when the site routes one (`landingUrl`, else `href`, among `PRODUCT_PAGE_PATHS`; Mention's is `/mention/`), else `/apps/<id>/` |
| `legal` | `pages` rows with a `legal-` slug (synced from `content/legal/`) whose slug is a document the site lists (`LEGAL_DOCUMENTS`) | `/transparency/legal/<slug>/` |

Translations are the `translations` rows the API overlays for `?locale=`. A row
counts when it carries the words a reader sees (a title, or for a product its
name, tagline or description): a row that only holds an image description
translates nothing.

## Every address is a page

What the site really serves decides each `url` (`server/data/supportKnowledgePaths.ts`),
so the feed has no entry that is a 404:

- **Rows need a page.** Help articles are the MDX files; a newsroom post's slug
  and a catalogue id must each be one path segment; a retired assistant
  redirects away; a `legal-` row the catalogue does not list (the retired
  per-product terms) is "not found"; a CMS page is only one in `PAGE_PATHS`.
- **A locale needs pages.** `/<code>/…` exists only for a locale the build
  mirrors (`translationReady`, the same answer as `/api/locales`; the edge
  redirects any other prefix to the English page) and for a route with a
  translation (`hasLocalizedVariants`: not `/peable`, `/horizon`,
  `/transparency/…` other than the translated legal documents, and FairCoin's
  pages only in the languages it writes). Where the page is not served in the
  requested locale the document is English, `locale: "en"`, at the English
  address; a translation row is never used for a page that does not show it.
- **Pinned to the site.** `scripts/support-knowledge-urls.test.ts` checks every
  table here against the route table of `src/App.tsx`, `hasLocalizedVariants`,
  the legal and transparency catalogues and the sitemap generator;
  `server/services/supportKnowledge.test.ts` fails when any emitted `url` is not
  in the set of servable addresses, in any of the fifteen locales.

Left out on purpose: the synced developer documentation (`/developers/docs`,
about two thousand English pages generated from package sources: the assistant
reads the documentation's own site for those), the academy lessons, changelog
entries, careers (Clarity Jobs) and the prompt phrases of CMS pages.

## The curated core

`core:oxy` (the company and its mission), `core:account` (Oxy account, Oxy ID,
sign-in), `core:oxy-one`, `core:products` (every product with its own site),
`core:contact` (support e-mail, help centre, status page), `core:licensing` and `core:earnings` (the
published answers to "is the code available, under what licence?" and "how does Oxy earn money?": Gemies'
support assistant answers those two questions, in the person's language, with exactly these documents and
their links, so a change to the FAQ answer changes what she says) and one `core:<product>`
for every product the site lists (`technologiesNavFallbackItems` and
`PRODUCT_SITES`).

Nothing in it is written for the feed. Each sentence is a key into the site's
dictionaries (`src/lib/i18n/locales/*`), named in
`server/data/supportKnowledgeCoreSpec.ts`. The server cannot import `src/`, so
`bun scripts/generate-support-knowledge-core.ts` copies those sentences into
`server/data/supportKnowledgeCore.generated.ts`; `scripts/support-knowledge-core.test.ts`
fails when the committed copy differs from the dictionaries. Run the generator
and commit the result when a sentence or a product changes on the site.

A core document is in a language only when every sentence of it is translated;
otherwise the whole document is English, `locale: "en"`. It is never half and
half. The owner's rules are pinned by that test, in every locale: no founding
year, no "open source" and no "ad-free".

## Adding a source

Build its documents in `server/services/supportKnowledge.ts` from the live table
(or file), add its rows' `id` and `updatedAt` to `computeVersion`, and pin it
in `server/services/supportKnowledge.test.ts`: a draft never appears, an
unpublished document vanishes and moves the version, and its address is a page
the site serves (extend `isServable` there and the tables in
`supportKnowledgePaths.ts` with the route it lives at).
