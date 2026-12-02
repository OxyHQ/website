# Company statements

Dated, sourced statements published under the Transparency Center at `/transparency/statements/`. The area is **driven by content and ships empty**: until a statement is `published` it does not exist (no page, sitemap entry or link; every statements URL answers 404). There is no feature flag to flip.

## Add a statement

1. Create `src/content/statements/<slug>.mdx`. The slug is the URL segment: lowercase letters, digits and hyphens.
2. Start with the front matter below, then write the statement in Markdown.
3. Open a PR. While `status: draft` the PR ships nothing public; the draft is not even built into production assets.
4. To publish, change `status` to `published` in a PR approved by Legal. On deploy, the following appear from that one change:
   - `/transparency/statements/<slug>/`, prerendered with its text, so it reads with JavaScript blocked
   - `/transparency/statements/`, the index
   - a "Statements" group on the Transparency Center (`/transparency/`)
   - sitemap entries for both pages
5. To withdraw one, set it back to `draft` or delete the file. It disappears from the next deploy. When the last published statement goes, the whole area returns to 404.

## Front matter

```mdx
---
title: Example statement
description: One sentence for search results and link previews.
date: 2026-01-15
asOf: 2026-01-10
status: published
---

This text is a placeholder. It is not a real statement.

## Details

Plain Markdown. `##` headings become the table of contents.

## Sources

- [Example source](https://example.com/source)
```

| Field | Required | Meaning |
| --- | --- | --- |
| `title` | yes | Heading and `<title>`. |
| `description` | yes | Meta description and Open Graph description. |
| `date` | yes | `YYYY-MM-DD`, the day it was issued. Orders the list; shown under the title. |
| `status` | yes | `draft` or `published`. Anything else fails the build. |
| `asOf` | no | `YYYY-MM-DD`. What the facts stated are accurate to, shown as "As of …". |
| `ogImage` | no | Site path or absolute URL for the link preview. |

**Sources and links** are part of the body: put them in a `## Sources` section as a Markdown list. That keeps them in the table of contents, in the no-JavaScript document and in every translation, with nothing extra to build.

Keep the body plain Markdown. It is also served as the no-JavaScript document, which does not run MDX components.

A malformed file (bad date, unknown status, bad slug) **fails the build** rather than being skipped, so a statement someone meant to publish cannot silently vanish.

## Translations

`<slug>.<code>.mdx` (for example `example-statement.es.mdx`) is the translated body for the same slug, with its own `title` and `description`. The default-locale file is required, and it alone decides the URL, date and whether the statement is published. A reader in a locale with no translation gets the default one.

Locale-prefixed URLs (`/es/transparency/statements/…`) are **not served yet**: `/transparency` is in `UNTRANSLATED_PREFIXES` (`src/lib/localizedRoute.ts`), so every `/es/…` URL there 301s to the English page and no hreflang is advertised. Translated files are therefore ready but not reachable until that prefix is lifted, which changes locale and redirect behaviour for the whole Transparency Center and needs the owner's decision.

## Drafts

- **Production**: drafts are not routed, listed, prerendered, in the sitemap or linked. `scripts/vite-statement-drafts.ts` rewrites the loader's glob to the published files only, so a draft is never compiled: its text, its slug and a chunk named after it are all absent from `dist/`.
- **Development** (`bun run dev`): a draft renders at its URL with `noindex` and a "Draft" label, and is listed on the index (but never on the hub), so you can preview it.

## Where it lives

| Concern | File |
| --- | --- |
| Content | `src/content/statements/` (empty in production) |
| Schema, slug and ordering rules | `src/content/schemas.ts`, `src/lib/statements.ts` |
| SPA loader | `src/content/statements-loader.ts` |
| Pages | `src/pages/StatementsPage.tsx`, `src/pages/StatementPage.tsx` |
| Prerender and sitemap routes | `scripts/statements-routes.ts`, used by `scripts/prerender.ts` |
| Draft filter for production builds | `scripts/vite-statement-drafts.ts` |
| Tests and example content | `scripts/statements.test.ts`, `scripts/fixtures/statements/` |

The example content lives in `scripts/fixtures/statements/` only. Never copy it into `src/content/statements/`; a test fails if a statement named `example*` is there.
