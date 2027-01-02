# Agent rules (full reference)

The complete, reasoned rules behind the short checklist in [`AGENTS.md`](../AGENTS.md). This file is not published to the docs site (only `docs.config.json` trees are). Headings here are the sections the old `AGENTS.md` carried; nothing was dropped, only moved.

## General rules

- **`tsc --noEmit` is NOT the check this project builds with.** `bun run build` runs `tsc -b`, which builds the referenced projects and sees errors the flat check does not (a locale missing a key, an unused declaration). Run `bunx tsc -b`.
- **Adding a key to `src/lib/i18n/locales/` means adding it to all fifteen.** Only `bn`, `hi`, `id` and `ru` are typed `Translations` (and they spread `...en`, so a section they leave out reads as English); the other eleven are plain objects, and `t` falls back to English for any key a locale lacks, silently. Translate it — a placeholder is read by whoever opens the thing. `/one` is guarded: `scripts/one-i18n.test.ts` fails the build when any of its strings, in any locale, is missing or still English, and `scripts/one-i18n.browser.test.ts` checks the rendered page in every locale and state.
- **Public `/developers/docs/**` special routes keep `PageShell` around their docs layout.** `DocsShell`/`DocsSubNav` are inner chrome, never replacements for the global header and footer.
- **Site admin = `website.content.manage`, held by `oxy` org owners/admins via oxy's first-party registry**; no grants or id lists. MCP asks the same key with the tool call (`isMcpSiteAdmin`); MCP non-admins read only via public REST routes, else admin-only (`docs/MCP.md`).
- **Careers are read-only Clarity Jobs** (`server/services/careers.ts`), written in Mention. No jobs table here.
- **No local auth middleware**: `@oxy.so/core/server` for every protected route.
- **The environment holds only credentials and per-environment endpoints that cannot be derived** (`.env.example` is the whole list). A limit, interval, feature switch, rollout hold, public id or public URL is a constant in code (`server/config.ts` for the API, the module that uses it for the SPA), changed by a reviewed commit. A client id or the support widget's tenant id ships inside the bundle, so it is public and never a variable. A new `process.env.X` or `import.meta.env.VITE_X` needs a secret or an endpoint that differs per environment to justify it; tests override the `config` object (`server/test/setup.ts`), not the environment.
- **Validate deploy-time configuration BEFORE `app.listen()`, never inside `connectWithRetry`** — a throw there reads as a database problem, re-runs migrations and stacks another sync interval per retry.

## Database (PostgreSQL, drizzle + postgres.js)

`DATABASE_URL` is the only knob and there is no fallback host — a missing URL fails at boot, never connects elsewhere. Schema in `server/db/schema/`, one file per domain; `bun run db:generate` writes SQL into `server/db/migrations/`, committed and applied at boot by `migrateUnderLock` (bare `migrate()` takes no lock), so no task serves a schema older than its code.

- **Primary keys are 24-character hex ids under the name `_id`** — the admin UI, every API response and every cross-table reference speak in them. New rows get the same shape from `newObjectId()`.
- **`.populate()` is `server/db/refs.ts`** — one query per referenced TABLE for a whole page of rows, never one per row. The API hands the frontend the referenced ROW in that field.
- **Sub-documents read and written as a unit are `jsonb`** (a page's sections, a hero's slots). Splitting them into child tables buys joins nobody asked for.
- **Every list query ends on `_id`.** Postgres returns heap order, which moves when a row is rewritten — so a list sorted on `order` alone reshuffles after an edit, and on a tied sort with `offset`/`limit` a row can appear on two pages or on neither. `_id` is unique and ascends with creation.
- **Never bind a JS array into a raw `sql` fragment** — `x = ANY(${ids})` sends it as ONE scalar and Postgres reads the first element as an array literal (`22P02`). Use `inArray`. A scalar into `@> ARRAY[${tag}]::text[]` is fine and is how the tag filters work.
- **A duplicate key is SQLSTATE `23505`, via `isUniqueViolation` in `server/db/pgErrors.ts`** — a route that does not check it answers 500 where it should answer 409.
- **Wholesale replacements run in a transaction** (pricing, testimonials, navigation, backup import) — the admin sends the full list, and a delete that succeeded without its insert leaves the site with no navigation.
- **A column holds shapes its declared type suggests it should not** (an absolute URL in a media-id field, text where blocks were declared). The frontend tolerates both, so this reads as content appearing rather than breaking — check the rows rather than trusting the declaration.

## Theme tokens

**Bloom is the only source of colour.** `src/index.css` imports `@oxy.so/bloom/design-tokens/theme.css` for the `--color-x` vocabulary and declares none of it locally — that import also brings `card`, `tertiary`, the status, chart and sidebar families, the type scale, radii and shadows, so reach for those before inventing a name.

- **Never hand-write a palette.** `src/styles/theme.generated.css` holds every resolved value and is written by `scripts/generate-theme-css.ts` from Bloom's own `getPresetVars` / `buildSeedScopeVars` (wired into `predev`/`prebuild`). The hand-written file it replaced had drifted into another palette with no `--card`, and every page here is PRERENDERED, so visitors saw that first.
- **A brand surface is one seed in `src/theme/brands.ts`** and Bloom's engine derives the ramp. A product stylesheet may hold type scale, rhythm and shape — **never a colour**; every value in one is a `var()` or a `color-mix()` over Bloom tokens.
- **Scoped blocks must carry the `--color-x` aliases as well as the canonical tokens** (hence `buildSeedScopeVars`) — an alias substitutes where it is DECLARED, so overriding `--background` inside a scope cannot move a `--color-background` declared at `:root`.
- **A palette cannot take a Tailwind variant.** A surface that changes palette at a breakpoint gets a second generated class inside a media query, from the same seed.
- **Verify a theme change in a real browser, comparing the palette BEFORE the app's JS runs against after** — tsc and the build cannot see this class of bug. Block `**/*.js` in Playwright rather than disabling JavaScript, or `page.evaluate` reads an empty document and every route "passes".

## Prerendering and SEO

`scripts/prerender.ts` writes `dist/<route>/index.html` for every route it enumerates, plus the sitemap index and its children, `llms-full.txt`, `_redirects`, `404.html` and `app-shell.html`. The `<head>` is the real `<SEO>` component's output through the SSR bundle; markdown routes render prose through `ArticleMarkdown`, capped per document; every other route is server-rendered from the app's component tree. **Procedure and the Search Console findings behind these rules: `docs/SEARCH-INDEXING.md`.**

- **A document's canonical URL ends in `/`, and so must every link to it.** Cloudflare 308s the bare form, so a react-router `<Link to="/pricing">` publishes a redirect as this site's idea of where the page is (725 URLs under "Page with redirect"). Import `Link`/`NavLink` from `src/lib/navigation`; `withDocumentTrailingSlash` is the one authority for links, canonical, hreflang, sitemap and feeds.
- **`_redirects` carries no `200` rewrite, ever.** Cloudflare matches one BEFORE the static asset: `/newsroom/*  /app-shell.html  200` shadowed every prerendered Newsroom document, `/developers/docs/*` shadowed 2,087, and the old `/*  /index.html  200` served the HOME PAGE for every retired URL. Unknown paths get `404.html`; the SPA fallback is `functions/_middleware.ts` upgrading that 404, from `src/lib/spaFallback.ts`. Neither fallback document may carry a static `robots` meta: Helmet manages only the tags it emits.
- **A locale mirror exists only where a translation does** — `src/lib/localizedRoute.ts`, one authority for `<SEO>`, sitemap and prerender. hreflang is reciprocal: it must carry the DEFAULT locale's self-reference, which `translationReady` never yields. And an unreachable `/api/locales` is not "no locales" — `_redirects` takes `localeReadinessKnown` apart, or one timeout 301s every live `/es/…` away.
- **A document's content is the page's own** — markdown for a document, the rendered component tree otherwise. Never write copy for the prerender, and never emit a heading that only repeats the `<title>`.
- **A locale mirror shows what the app shows in that locale**: the rendered tree, or the newsroom post as the API serves it for that locale.
- **A Newsroom post has one document builder, `scripts/newsroom-document.ts`, and two callers**: the build, and `functions/_middleware.ts` for a post published after the deploy (bundled by `scripts/build-newsroom-edge.ts` into `dist-edge/`, which the middleware imports). Never write a second head or article renderer for the edge; `prerender.ts` fails the build if the bundle writes different bytes than the build for any post. Keep `src/ssr/newsroomEdge.tsx` off `entry-server.tsx` and `api/hooks.ts`, which carry the whole application, and do not add a Node built-in or file read to anything it imports.
- **A Newsroom draft is previewed at `/newsroom/preview/<slug>/`, admin-only, and nowhere else** (`src/lib/newsroomPreview.ts`). The document is the SPA shell (`isSpaFallbackPath`), never prerendered, never in a sitemap or the feed, never rendered at the edge (`matchNewsroomPostPath` does not match it), answered by the edge middleware with **HTTP 404** (the shell as its body, `private, no-store`, `noindex`, `no-referrer`: Oxy sessions are bearer tokens the page holds, never cookies, so the edge cannot tell an admin's document request from anyone's; the page then shows a confirmed admin the post and everyone else "Post not found"), never in a sitemap (`buildSitemapXml` drops it) and disallowed in `robots.txt`. The page asks `useAdminAccess` first and only then requests `GET /api/newsroom/<slug>?preview=true`, which the API answers for a site admin only, `private, no-store`; everyone else gets the 404 of a missing post. Do not add a signed-token or edge-rendered preview: the edge caches by URL and `cacheEverything`, and a draft in that cache is public. Tests: `server/routes/newsroomPreview.test.ts`, `scripts/newsroom-preview.test.ts`.
- **Rendering must be server-safe**: guard `window`, `document` and storage reads in render with the first visit's default.
- The app mounts with `createRoot`. The content is served inside `#root`; `main.tsx` moves its `[data-site-first-paint]` wrapper beside the root before mounting, where it stays visible until the requested route commits, so React never reconciles the static snapshot. **Do not switch to `hydrateRoot`** without making the markup match the client's first render.
- **Verify with JavaScript blocked, and mind the trailing slash** — `vite preview` answers the slashless form with the SPA fallback, so a slashless probe reads an empty shell.

## Feature board

`TrackedRepo` is the single source for which repos the site knows about, and one row drives two unrelated surfaces. **Never conflate the switches:** `active` gates the changelog release sync only; `featureBoard` gates /features AND is the owner allow-list (which is why the board spans two orgs with no org constant anywhere — adding an org is a row, never a code change); `acceptsProposals` additionally lets a signed-in visitor open an issue.

- **The board's write credential is `FEATURE_BOARD_GITHUB_TOKEN`, never a `GITHUB_*` name** — that name is its SSM parameter (`/oxy/website-api/`) and task-definition key, and SSM is the only copy of a runtime secret (oxy-infra runbook 46); GitHub holds none.
- **Priority labels are reconciled on a schedule with hysteresis, never per vote.** A label write is a permanent timeline event on someone's issue. Tiers carry `enterAt`/`exitAt` and the gap is what stops an issue on a boundary relabelling itself all day; the reconcile re-reads the issue's labels immediately before writing and writes nothing when they already match.

## Deploy

Frontend: Cloudflare Pages project `oxy-website` from `dist/`. Backend: ECS Fargate at `website-api.oxy.so`, `oven/bun` image running TypeScript directly (no compile step).

- **A green deploy job is not a deploy** — the circuit breaker rolls back and `ecs wait services-stable` exits 0 on the OLD image. Confirm the PRIMARY deployment's `rolloutState` or the running tasks' image digest.
- **Editing `.github/workflows/` can block every subsequent run** — GitHub rescans a changed workflow and can hold runs at `action_required` until someone clicks approve in the UI; there is no API for it. The scan is per file version, so reverting to bytes that already ran gets deploys moving again.
