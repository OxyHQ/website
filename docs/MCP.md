# MCP server

`website-api.oxy.so/mcp` exposes the site's content tools (newsroom, pages,
team, products, Academy, help, pricing, locales, media and the rest) to MCP
clients such as Claude. Code: `server/mcp.ts` (tools, catalog, transport) and
`server/mcpAccess.ts` (who may call what).

## Connecting

Add a custom connector with the URL `https://website-api.oxy.so/mcp` and let the
client sign in (in claude.ai: **Iniciar sesión / Sign in**, client registration
automatic). The client discovers Oxy from the 401 challenge and the metadata at
`/.well-known/oauth-protected-resource/mcp`, and the person approves the
connection on auth.oxy.so. There are no API tokens to create or paste.

## Who can do what

| Person | Tools |
| --- | --- |
| Holds the Oxy Website permission `website.content.manage` | every tool |
| Anyone else with an Oxy account | reads only, answered from the public REST route |

A website admin is the same person on MCP as on the site's own admin routes:
whoever Oxy says holds `website.content.manage` on the **Oxy Website**
application. Oxy decides it in one place, its application-permission resolver
(the one behind `roles/me`). The Oxy Website is one of Oxy's own applications,
so the key is declared in Oxy's code and held by the owners and admins of the
organization that owns it (oxy ADR 0056). Making someone a website admin means
giving them that role in the organization; nobody is granted it per person.
There is no list of user ids in this deployment. Each tool call asks Oxy with its own access token —
`oxyService.appPermissionsFor(context.request)` through `isMcpSiteAdmin`
(`server/middleware/siteAdmin.ts`), which `@oxy.so/core` sends to
`POST /auth/mcp/oauth/app-permissions`. A write asks fresh, so a lost role
stops writing at once; reads may reuse an answer for 30 s. When Oxy cannot
answer, the call fails with `service_unavailable` — never the reader's answer in
its place.

A non-admin read is not a filtered copy of the admin query: the tool requests the
site's own `/api/...` route with no credentials, so it returns exactly what an
anonymous visitor receives. A read with no public route (`list_media`,
`list_pages`, translations, referrals, tracked repos) is admin-only, and a filter
the public route does not implement (drafts, changelog search, course level) is
refused rather than silently dropped.

The acting account is the connection's active account — the one Oxy reports on
introspection — so a connection that holds several accounts reads and writes as
the one it is acting as (`actorId`: idempotency keys, rate limits, authorship).
Whether it may use admin tools is a question about the PERSON: Oxy answers for
whoever authorized the connector, whichever account it is acting as. Linking
someone else's account lends the connector that account, never its owner's
admin permission.

## How it is wired

- **Stateless transport.** Every request carries its token and is checked live
  against Oxy (`/auth/mcp/oauth/introspect`), so any ECS task can answer any
  request. The previous in-memory sessions broke whenever a follow-up request
  landed on the other task.
- **Catalog registration.** Oxy only issues tokens for a resource some catalog
  declares. In production the API registers `WEBSITE_MCP_CATALOG` at boot
  (`server/services/mcpCatalogRegistration.ts`) with its service credential,
  which needs the `catalogs:write` scope and the `catalog:website` capability on
  the **Oxy Website** application (`OxyHQServices` seed specs). It keeps
  retrying a registry outage with capped, jittered backoff (honouring
  `Retry-After`) until it lands, stops on a configuration refusal (a 4xx other
  than 401/408/429), and never re-registers once registered. Oxy keeps the last
  successful registration as the active one, so an old task still retrying
  during a deploy can reactivate the older catalog — compare `catalogHash`
  across tasks if MCP sign-in misbehaves after a deploy.
- **Status.** `GET /api/mcp/status` (public, no secrets) reports database
  readiness, the registration state, catalog version and hash, attempts, last
  success and a sanitized last error. It never affects `/api/health`.
- **Public docs** live in `src/content/mcp/`; `scripts/mcp-docs.test.ts` fails
  the build if they describe the retired static-token architecture outside a
  migration section.
- **Layout.** `server/mcp.ts` mounts the transport. Tools are declared by domain
  in `server/mcp/tools/*.ts` (listed in `tools/index.ts`), compiled into the
  catalog and dispatched by `server/mcp/catalog.ts`; shared input building blocks
  are `server/mcp/schemas.ts`, write patterns `server/mcp/writes.ts`, locale
  overlays `server/mcp/localized.ts`, errors `server/mcp/results.ts`. Business
  rules shared with REST live in `server/services/` (slugs, locales, media,
  translations, hero, newsroom).
- **Adding a tool** means a `server.tool(name, description, shape, handler,
  options)` in its domain file, a row in `MCP_TOOL_ACCESS` and, for a write, a
  row in `MCP_WRITE_EFFECTS`. The boot fails if any is missing. Then run
  `bun server/scripts/generate-mcp-tool-reference.ts`: `server/mcp/reference.test.ts`
  fails while `src/content/mcp/tools.mdx` disagrees with the catalog.

## Contracts a tool must keep

- **Errors.** A handler throws (or returns `toolError(e)`); `server/mcp/results.ts`
  turns it into `isError: true` with a stable `code` (`invalid_request`,
  `not_found`, `permission_denied`, `conflict`, `idempotency_conflict`,
  `precondition_failed`, `request_too_large`, `rate_limited`,
  `service_unavailable`, `internal_error`), a message and `retryable`. An
  unexpected failure is logged in full under a `reference` and answered
  generically — never a stack, SQL or storage detail. Services shared with REST
  throw `DomainError` (`server/utils/domainError.ts`) and each surface maps its
  `kind`.
- **Actor.** Handlers receive `ToolContext.actorId`, the authenticated active
  account. Audit fields (`uploadedBy`, the `[mcp:audit]` log line) come from it,
  never from input; editorial fields such as a post's `oxyUserId` may name
  someone else and default to the actor.
- **Effects.** `MCP_WRITE_EFFECTS` is declared per tool, not derived from the
  name. `idempotency: 'supported'` is Oxy's contract for "accepts an
  idempotency key" (the contract refuses a write without it), and every write
  does: `idempotencyKey` is added to its schema and `server/mcp/idempotency.ts`
  commits the write and its record in one transaction under an advisory lock, so
  a retry on any task replays the result and a changed input with the same key
  is an `idempotency_conflict`. `repeatSafe` records whether a repeat WITHOUT a
  key is harmless. `rollback: 'manual'` must name the real `undo` tool.
  Limitation: `@oxy.so/mcp` maps `idempotency !== 'none'` to MCP's
  `idempotentHint`, which for a create is only true when a key is sent.
- **One output contract.** A tool declares `outputSchema` (and `output: 'items'`
  for an array, sent as `{ items }`); admin and reader results are validated
  against the same schema. Lists take `page` (≥1) and `limit` (1–100, default
  20); newsroom listings are summaries unless `view: 'full'`.
- **Reader semantics.** A reader's read goes to the public route. A filter it
  cannot express (`status`, `featured: false`, `active: false`, admin filters)
  throws `PublicReadRefused` in `mcpAccess.ts` → `permission_denied`. A tool
  with `localized: true` takes `locale`; an unknown locale is `invalid_request`
  on both paths, and admins get the same `applyTranslations` overlay readers do.
- **Concurrency and previews.** Updates take `expectedUpdatedAt`, checked inside
  the UPDATE (`writes.ts`, millisecond precision) → `precondition_failed` with
  the current value. Deletes and whole-list replaces take `dryRun`, which runs
  the same lookup and precondition and writes nothing; deleting a document also
  deletes its translations in the same unit of work.
- **Translations** (`services/translations.ts`): the document must exist, the
  locale must be configured and not the default, and only content columns can
  be overridden (identity, state, ordering, references and dates are refused),
  with the column's type. `upsert_translation` merges by default; `mode:
  'replace'` and `removeFields` are explicit.
- **Discovery.** `describe_access` lists every tool with availability for the
  acting account and its options; `get_mcp_status` reads `/api/mcp/status`.
- **Reads never write.** `get_hero` returns the shipped defaults (`_id: null`)
  when the table is empty rather than inserting.
- **Slugs** (`server/services/slugs.ts`): generated from the title when omitted,
  claimed by the unique index itself (numbered, then random suffix); an explicit
  slug is never rewritten — a collision is a `conflict`.
- **Locales** (`server/services/locales.ts`, shared with REST): every
  default-changing operation is one transaction under an advisory lock, and
  exactly one enabled default always remains. Other tasks see a change within
  the locale cache TTL (10 s).
- **Media** (`server/services/media.ts`, shared with REST; `docs/OXY-FILES.md`):
  images are files of the Oxy Website application in Oxy Files. The upload
  tools have Oxy import the URL, then read the stored bytes back and validate
  them (JPEG, PNG, GIF, WebP, AVIF; no SVG; 40 MiB, 40 MP), reuse an identical
  existing row, register the row's reference and attach to their target in the
  same transaction as the media row; a failure leaves a file nothing uses,
  which Oxy collects. Several rows can share one file, each with its own
  reference. A delete refuses media still referenced unless `force`, withdraws
  the reference (queued in `oxy_file_reference_removals` and swept if Oxy is
  away) and deletes the file once no row uses it.
- **Diagnostics.** `debug_upload_test` exists only while
  `DIAGNOSTIC_TOOLS_ENABLED` (`server/mcp/catalog.ts`) is on, which no deploy
  sets, and deletes the row it wrote in `finally`.

## Limits, protocol and telemetry

- **Usage limits.** Each account spends cost units per minute (read 1, write 5,
  upload/bulk/sync 25; `config.mcp.rateLimitPerMinute`, 600), counted in
  `mcp_rate_limits` so the limit holds across tasks. Over the limit a call is
  `rate_limited` with `retryAfterSeconds`. Only the account id and a count are
  stored; a counter failure lets the call through rather than failing all traffic.
- **Protocol revisions.** The transport is `@oxy.so/mcp` 1.0.0 over
  `@modelcontextprotocol/sdk` 1.30.0, which accepts `2025-11-25`, `2025-06-18`,
  `2025-03-26`, `2024-11-05` and `2024-10-07`. **`2026-07-28` is not supported**:
  a request announcing it gets 400 (`server/mcp/http.test.ts`). Support belongs
  in `OxyHQ/oxy/packages/mcp`, then a version bump here — never hand-written
  framing in this repo.
- **Telemetry.** One `[mcp:call]` line per call (tool, acting account, request id,
  ok, error code, duration, response bytes) and one `[mcp:audit]` line per applied
  write. No tokens, bodies, URLs or IPs.
- **Known SDK limitations** (OxyHQ/oxy#1314): `idempotentHint` is derived
  from key support rather than repeat safety, and the transport rebuilds the
  McpServer and converts every tool schema on each request.

## Tests

`bun run test:server` runs the server suite against a real PostgreSQL
(`TEST_DATABASE_URL`, local host, database name containing `test` — it is wiped
between tests). Oxy Files, the legacy object storage and remote downloads are
in-memory doubles (`server/test/setup.ts`). `server/mcp/http.test.ts` drives the real Express app
with a fake Oxy introspection endpoint: CORS, host, body limit, revoked/expired/
wrong-resource tokens, scopes and the active account. CI runs it in
`.github/workflows/checks.yml` (job `server`) for any change under `server/`.
