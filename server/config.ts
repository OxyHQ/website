// `.env` is loaded by Bun itself (the server and every script run on Bun)
// before any module runs; a variable the shell already set wins.
//
// The environment carries only what cannot live in code: credentials, and the
// endpoints that differ per environment and cannot be derived (PORT, DATABASE_URL,
// R2_ENDPOINT). Every other value here is a constant, changed by a reviewed commit.

export const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  /**
   * Postgres connection string. Read here only so a missing value is reported
   * with the rest of the configuration; `db/postgres.ts` is what opens the pool.
   */
  databaseUrl: process.env.DATABASE_URL || '',
  oxyApiBase: 'https://api.oxy.so',
  /**
   * The Oxy Website application. Unset, `OxyServer` reads it from the
   * workload's own service token, which names the application it is bound to.
   * Only the test suite sets it (`server/test/setup.ts`).
   */
  oxyApplicationId: undefined as string | undefined,
  /**
   * Clarity Jobs, the only source of the careers page. Oxy's openings are
   * authored in Mention and indexed by Clarity; this site stores none of them.
   */
  clarity: {
    apiUrl: 'https://api.clarity.surf',
    /** The employer name Clarity's `employers` filter matches exactly. */
    careersEmployer: 'Oxy',
    /**
     * Where Oxy publishes its openings. Both filters apply together, so a
     * listing elsewhere that merely calls its employer "Oxy" never lands on
     * oxy.so. Mention's openings moved to mention.org; listings Clarity indexed
     * under the old host stay until it is gone.
     */
    careersSourceDomains: ['mention.org', 'mention.earth'],
  },
  mcp: {
    /**
     * The MCP endpoint's canonical URL. Oxy binds every access token to it, so
     * it must match the host clients connect to exactly.
     */
    resource:
      process.env.NODE_ENV === 'production'
        ? 'https://website-api.oxy.so/mcp'
        : `http://localhost:${process.env.PORT || '4000'}/mcp`,
    /** Browser origins allowed to call the endpoint, on top of Claude's. */
    allowedOrigins: [] as string[],
    /**
     * Cost units one account may spend per minute across every task (a read
     * costs 1, a write 5, an upload, bulk upload or sync 25). Counted in
     * Postgres, so the limit holds however many tasks serve the endpoint.
     */
    rateLimitPerMinute: 600,
  },
  // Server-only secret used to sign Intercom Messenger JWTs for authenticated
  // Oxy users. It is optional so visitors keep working before the workspace
  // security setting and production secret are enabled.
  intercomMessengerSecret: process.env.INTERCOM_MESSENGER_SECRET || '',
  // Canonical public origin used to build absolute URLs (sitemap, feeds).
  siteUrl: 'https://oxy.so',
  // The locale served at the bare path; every other locale lives under
  // `/<code>/…`. Mirrors the SPA's static DEFAULT_LOCALE (src/lib/i18n/types.ts)
  // and must stay in sync with it — this is deliberately NOT the CMS-configured
  // default, which an editor can change without the route shape following.
  defaultLocale: 'en',
  githubToken: process.env.GITHUB_TOKEN || '',
  featureBoard: {
    // Token used to CREATE issues and to WRITE priority labels in the tracked
    // repos, so it needs `issues: write` on every org the board covers. Kept
    // separate from `githubToken` (read-only release sync) so the write scope
    // is not handed to code that only ever reads, and it is deliberately not
    // named `GITHUB_*`: GitHub reserves that prefix for Actions secrets, so a
    // `GITHUB_`-prefixed name could never be provisioned through the repo
    // secret to SSM sync that feeds this service.
    githubToken: process.env.FEATURE_BOARD_GITHUB_TOKEN || '',
    // Durable per-user proposal quota. Counted from the FeatureProposal
    // collection, so it holds across instances and across restarts, unlike the
    // in-process burst limiter that sits in front of it.
    proposalsPerWindow: 5,
    proposalWindowHours: 24,
    // Burst guard, per authenticated user, in front of the durable quota.
    proposalBurstPerMinute: 2,
    priorityReconcileMinutes: 60,
  },
  statusHistory: {
    // How often the background job snapshots the live /status probe cache into
    // daily uptime rollups, and how long those rollups are kept.
    snapshotIntervalMinutes: 5,
    retentionDays: 90,
  },
  /**
   * Oxy Files (ADR 0043): every image and video the site stores is a file the
   * Oxy Website application owns. `services/oxyService.ts` authenticates the
   * workload through Oxy's shared AWS provider; own calls need no OAuth scopes.
   * File ownership and reference authorization remain enforced.
   * `docs/OXY-FILES.md` is the procedure.
   */
  oxyFiles: {
    /** Where Oxy serves public files: `<cloudUrl>/<fileId>[?variant=…]`. */
    cloudUrl: 'https://cloud.oxy.so',
    /**
     * The signing secret of this application's file-events endpoint, shown once
     * when the endpoint is set in the console. Without it every event but the
     * endpoint's verification challenge is answered 503, so Oxy retries it.
     */
    webhookSecret: process.env.OXY_FILES_WEBHOOK_SECRET?.trim() || '',
    /** How often a task reconciles the site's references with Oxy (one task runs it at a time). */
    reconcileIntervalHours: 24,
  },
  /**
   * The storage the site wrote to before Oxy Files: objects under
   * `public/oxy-website/`, served from `cdnBaseUrl/oxy-website/…`. Read by the
   * migration and by deletes of rows not yet migrated, and written only for an
   * SVG an Oxy API without ADR 0043 stage 4c refuses (`services/oxyFiles.ts`).
   * Retired by `docs/OXY-FILES.md`.
   *
   * Their own Cloudflare R2 bucket, `oxy-website-legacy-media` (OxyHQ/oxy ADR
   * 0047), through a token scoped to that one bucket. The environment holds
   * only what is account-specific or secret: R2_ENDPOINT, R2_ACCESS_KEY_ID,
   * R2_SECRET_ACCESS_KEY. Never through AWS_ENDPOINT_URL / AWS_ACCESS_KEY_ID:
   * the CloudWatch and activity clients read those too.
   */
  s3: storageConfig(),
};

function storageConfig() {
  const endpoint = process.env.R2_ENDPOINT?.trim() ?? '';
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() ?? '';
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() ?? '';
  const missing = Object.entries({
    R2_ENDPOINT: endpoint,
    R2_ACCESS_KEY_ID: accessKeyId,
    R2_SECRET_ACCESS_KEY: secretAccessKey,
  })
    .filter(([, value]) => value === '')
    .map(([name]) => name);
  if (missing.length > 0) {
    throw new Error(`The legacy media store needs ${missing.join(', ')}`);
  }
  return {
    endpoint,
    // R2 has one region; `auto` is what its S3 API expects.
    region: 'auto',
    bucket: 'oxy-website-legacy-media',
    credentials: { accessKeyId, secretAccessKey },
    // Objects are under this prefix; the CDN prepends it when serving.
    keyPrefix: 'public/',
    cdnBaseUrl: 'https://cloud.oxy.so',
  };
}
