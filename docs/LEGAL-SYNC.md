# Legal page sync

`content/legal/*.cms.json` are the source of the legal pages: `terms` and `privacy`, and the six CrowdSource documents (`crowdsource-terms`, `crowdsource-privacy`, `crowdsource-api`, `crowdsource-integrators`, `crowdsource-catalog`, `crowdsource-council`). The prerendered HTML reads them at build time; browsers that run JavaScript read the CMS rows (`legal-terms`, `legal-privacy`, `legal-crowdsource-terms` and so on) through `GET /api/pages/:slug`. The sync keeps the two equal, with no token.

A new document needs four things in one PR: its `content/legal/<path>.cms.json`, an entry in `LEGAL_DOCUMENTS` (`src/lib/transparency.ts`, which gives it the route `/transparency/legal/<path>/`, the `/legal/<path>` redirect, the sitemap and search entries and the index card), an entry in `LEGAL_PAGES` (`server/services/legalPages.ts`) and a line in `legalPublications` (`scripts/prerender.ts`) so the static page carries the text.

The CrowdSource files are a structural mapping of the texts Legalus finalised (v1.0): the H1 is the first section's heading, each `##` heading is a section heading, each `###` heading an `<h3>` in its section, and the wording is not touched. A change to the wording is a new version from Legalus, replaced in the JSON as a whole.

## Editing a legal document

Change the JSON in a PR. The deploy that ships it writes the row: the server calls `syncLegalPages` (`server/services/legalPages.ts`) at every boot, after migrations. A task that boots later finds equal content and writes nothing.

Check before merging, against a database that holds the current row:

```bash
bun run legal:sync --dry-run   # old and new hash and byte size, what would change; writes nothing
bun run legal:sync             # the same write the boot step does
bun run legal:sync --slug legal-x --file path/to/x.cms.json   # one document, even one not in LEGAL_PAGES yet
```

## What it does and does not do

- Compares a SHA-256 of the canonical content (`title`, `description`, `sections`, `promptPhrases`, keys sorted). Equal: no write, `updatedAt` untouched. The slug is locked (advisory lock, held to the end of the transaction) for the compare and the write, so two tasks booting together write once.
- Keeps the row's `_id`, `slug` and `createdAt`; creates the row when it is missing.
- Replaces the row's content with the file's. An edit made in the admin to these two rows is overwritten by the next differing deploy: change the JSON, not the row.
- Logs `[legal-sync] <slug>: <status> hash <old> -> <new>, <old> -> <new> bytes` on every boot.

## When it refuses

A document that fails a guard is logged as `[legal-sync] refused …`, left as it is, and the boot goes on; the deploy is green and the row stays old, so read the log (`bun run legal:sync --dry-run` prints the same reason and exits 1).

- **Spec** (`LEGAL_PAGES` in `legalPages.ts`): the section count and the headings behind pinned anchors. Section `n` renders as `#section-n`, and those anchors are linked from the Terms, product pages and sent emails (Terms: `#section-12` Paid services, `#section-26` Annex D, `#section-27` Annex C).
- **Published structure**: every section already in the row keeps its place and heading. A section can be appended; none can be dropped, renamed or reordered.

A page outside `LEGAL_PAGES` synced with `--slug`/`--file` is specced from its own file (its section count, no pinned anchors); the published-structure guard still applies. Add the page to `LEGAL_PAGES` for it to sync at boot and to pin its anchors.

A deliberate structural change updates `LEGAL_PAGES` in the same PR; if it renames or reorders published sections it also needs a one-off edit of the row by the owner, because the sync will not do it.
