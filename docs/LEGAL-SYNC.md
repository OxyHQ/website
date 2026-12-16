# Legal page sync

`content/legal/*.cms.json` are the source of the legal pages: `terms` and `privacy`, and the six CrowdSource documents (`crowdsource-terms`, `crowdsource-privacy`, `crowdsource-api`, `crowdsource-integrators`, `crowdsource-catalog`, `crowdsource-council`), plus `ethos-thresholds` (the rule behind the minimum Ethos for a few extras: figures taken from `docs/ethos/dynamic-thresholds.md` in the oxy repository, versioned, with its change log in the last section). The prerendered HTML reads them at build time; browsers that run JavaScript read the CMS rows (`legal-terms`, `legal-privacy`, `legal-crowdsource-terms` and so on) through `GET /api/pages/:slug`. The sync keeps the two equal, with no token.

A new document needs these in one PR: its `content/legal/<path>.cms.json`, a translated copy in each `content/legal/<locale>/`, an entry in `LEGAL_DOCUMENTS` and in `TRANSLATED_LEGAL_SLUGS` (`src/lib/transparency.ts`, which give it the route `/transparency/legal/<path>/`, the locale mirrors, the `/legal/<path>` redirect, the sitemap and search entries and the index card) and an entry in `LEGAL_PAGES` (`server/services/legalPages.ts`).

The CrowdSource files are a structural mapping of the texts Legalus finalised (v1.0): the H1 is the first section's heading, each `##` heading is a section heading, each `###` heading an `<h3>` in its section, and the wording is not touched. A change to the wording is a new version from Legalus, replaced in the JSON as a whole.

## Languages

English (`content/legal/<path>.cms.json`) is the source and prevails; the translations are for convenience (Terms, section 1.5). The council agreement template is the exception: it is drafted in Spanish under Spanish law, so `content/legal/es/crowdsource-council.cms.json` is its original and the English file translates it (`legalTranslationNotice`).

`content/legal/<locale>/<path>.cms.json` (`es`, `ca`) holds `slug`, `locale`, `sourceHash`, `title`, `description` and `sections`. A page never carries a second language: each language has its own URL (`/<locale>/transparency/legal/<path>/`), prerendered, with hreflang and sitemap alternates, and its own row in `translations` that the API overlays for `?locale=`. Other locales read the English text under their own chrome and have no mirror.

Rules for a translation:

- The same number of sections as the English, in the same order, so `#section-n` means the same clause in every language.
- The same links, clause numbers and figures. Links keep the English address; the site adds the locale prefix when the target is translated.
- `sourceHash` is `hashLegalContent` (`server/services/legalContent.ts`) of the English file it translates. **Changing the English makes the tests fail until each translation is updated and carries the new hash**, which `server/services/legalPages.test.ts` reports.

Adding a translation locale means adding it to `LEGAL_TRANSLATION_LOCALES` in both `src/lib/transparency.ts` and `server/services/legalContent.ts`, with all its files.

## Editing a legal document

Change the JSON in a PR. The deploy that ships it writes the row: the server calls `syncLegalPages` (`server/services/legalPages.ts`) at every boot, after migrations. A task that boots later finds equal content and writes nothing.

`content/legal/**` is one of the paths of `.github/workflows/deploy-aws.yml`, so a PR that changes only JSON rolls the API when it merges.

Check before merging, against a database that holds the current row:

```bash
bun run legal:sync --dry-run   # old and new hash and byte size, what would change; writes nothing
bun run legal:sync             # the same write the boot step does
bun run legal:sync --slug legal-x --file path/to/x.cms.json   # one document, even one not in LEGAL_PAGES yet
```

## What it does and does not do

- Compares a SHA-256 of the canonical content (`title`, `description`, `sections`, `promptPhrases`, keys sorted). Equal: no write, `updatedAt` untouched. The slug is locked (advisory lock, held to the end of the transaction) for the compare and the write, so two tasks booting together write once.
- Keeps the row's `_id`, `slug` and `createdAt`; creates the row when it is missing.
- Writes each translation to the `translations` row (`collection_name = 'pages'`, `document_id` = the page's `_id`) of its locale, in the same transaction, under the same compare.
- Replaces the row's content with the file's. An edit made in the admin to these rows or their translations is overwritten by the next differing deploy: change the JSON, not the row.
- Logs `[legal-sync] <slug> (<locale>): <status> hash <old> -> <new>, <old> -> <new> bytes` on every boot.

## When it refuses

A document that fails a guard is logged as `[legal-sync] refused …`, left as it is, and the boot goes on; the deploy is green and the row stays old, so read the log (`bun run legal:sync --dry-run` prints the same reason and exits 1).

- **Spec** (`LEGAL_PAGES` in `legalPages.ts`): the section count and the headings behind pinned anchors. Section `n` renders as `#section-n`, and those anchors are linked from the Terms, product pages and sent emails (Terms: `#section-12` Paid services, `#section-24` Federation, recommendations, badges and paid promotion, `#section-25` Payments for merchants and wallets, `#section-26` Bundles, credits and storage, `#section-27` Model withdrawal form).
- **Published structure**: every section already in the row keeps its place and heading. A section can be appended; none can be dropped, renamed or reordered.
- **Translation**: its section count differs from the English, or its `sourceHash` is not that English. A refused English document leaves its translations untouched.

A page outside `LEGAL_PAGES` synced with `--slug`/`--file` is specced from its own file (its section count, no pinned anchors, no translations); the published-structure guard still applies. Add the page to `LEGAL_PAGES` for it to sync at boot and to pin its anchors.

### A deliberate restructure

A change that drops, renames or reorders published sections updates `LEGAL_PAGES` and sets `restructuredFrom` to the exact headings published now. The sync replaces a row showing those headings and keeps refusing any other. Anchors that disappear from a page but are linked from outside go in `retiredLegalAnchor` (`src/lib/transparency.ts`), which sends readers to where the text moved, in the language they are reading: `#section-29` of the Terms (once Annex F) now opens `#section-12`, and `#section-28` (once Annex E) opens `#section-26-heading-4`.
