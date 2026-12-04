import { clarityForOxyService } from '@clarity.surf/sdk/server';
import { type ClarityClient, ClarityError, type JobPosting } from '@clarity.surf/sdk';
import { config } from '../config.js';
import { oxyService } from './oxyService.js';

/**
 * The careers page reads Oxy's open roles from Clarity Jobs. Mention is where
 * they are written, Clarity is where they are indexed, and this site keeps no
 * copy: no table, no admin, no translation overlay.
 */

/** The fields the careers pages render. Everything else Clarity returns stays behind. */
export type CareerJob = Pick<
  JobPosting,
  | 'id'
  | 'title'
  | 'description'
  | 'responsibilities'
  | 'qualifications'
  | 'skills'
  | 'employer'
  | 'locations'
  | 'workplaceType'
  | 'employmentTypes'
  | 'salary'
  | 'occupationalCategory'
  | 'canonicalUrl'
  | 'applyUrl'
  | 'publishedAt'
  | 'validThrough'
>;

/**
 * Every careers view spends Clarity search quota, so the list is shared across
 * requests for this long. An opening published in Mention shows up within it.
 */
const CACHE_TTL_MS = 5 * 60_000;
/**
 * How long the last good list may stand in for a Clarity that is not answering.
 * Past it, a role that has since closed is a worse answer than an error.
 */
const STALE_MAX_MS = 24 * 60 * 60_000;
/**
 * The longest one read of Clarity may take. Clarity cancels its own search
 * statement at 10 seconds, so a shorter bound would drop answers still coming.
 */
const UPSTREAM_TIMEOUT_MS = 12_000;
/** After a failed read, Clarity is left alone for this long. */
const RETRY_COOLDOWN_MS = 30_000;
/** The first-read retries at boot double from the cooldown up to this. */
const WARM_RETRY_MAX_MS = CACHE_TTL_MS;
const PAGE_SIZE = 50;
/** A hard stop so a cursor that never ends cannot loop the process. */
const MAX_PAGES = 10;

let client: ClarityClient | undefined;

function clarity(): ClarityClient {
  client ??= clarityForOxyService(oxyService, {
    baseUrl: config.clarity.apiUrl,
  });
  return client;
}

function toCareerJob(job: JobPosting): CareerJob {
  return {
    id: job.id,
    title: job.title,
    description: job.description,
    responsibilities: job.responsibilities,
    qualifications: job.qualifications,
    skills: job.skills,
    employer: job.employer,
    locations: job.locations,
    workplaceType: job.workplaceType,
    employmentTypes: job.employmentTypes,
    salary: job.salary,
    occupationalCategory: job.occupationalCategory,
    canonicalUrl: job.canonicalUrl,
    applyUrl: job.applyUrl,
    publishedAt: job.publishedAt,
    validThrough: job.validThrough,
  };
}

function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

/** The same two constraints the search applies, for a listing fetched by id. */
function isOxyOpening(job: JobPosting): boolean {
  const { careersEmployer, careersSourceDomains } = config.clarity;
  if (job.status !== 'active') return false;
  if (job.employer.name.toLowerCase() !== careersEmployer.toLowerCase()) return false;
  const host = job.source.domain.toLowerCase();
  return careersSourceDomains.some((domain) => hostMatches(host, domain.toLowerCase()));
}

/** What the feed needs from Clarity: the two reads, each cancellable. */
export type CareersSource = Pick<ClarityClient['jobs'], 'search' | 'get'>;

/** Clarity did not answer and nothing trustworthy is held to serve instead. */
export class CareersUnavailableError extends Error {
  constructor(options?: { cause?: unknown }) {
    super('Open roles are temporarily unavailable', options);
    this.name = 'CareersUnavailableError';
  }
}

/** Seconds a refused caller should wait before asking again. */
export const CAREERS_RETRY_AFTER_SECONDS = RETRY_COOLDOWN_MS / 1000;

/**
 * Bound one read. The signal cancels the request; the race also covers work the
 * signal does not reach, such as minting the service token.
 */
async function withDeadline<T>(ms: number, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new DOMException(`Clarity did not answer in ${ms} ms`, 'TimeoutError');
      controller.abort(error);
      reject(error);
    }, ms);
  });
  try {
    return await Promise.race([work(controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Oxy's open roles with a stale-while-revalidate cache in front of Clarity.
 *
 * - Fresh list: served as is.
 * - Expired list: served at once while one background read replaces it. A list
 *   with roles in it survives failed reads for {@link STALE_MAX_MS}.
 * - Nothing to serve: the caller waits for a read, and gets
 *   {@link CareersUnavailableError} if it fails. An empty list is only ever
 *   Clarity's own answer, so once a read fails it is not repeated as one.
 */
export function createCareersFeed({
  source,
  now = Date.now,
  timeoutMs = UPSTREAM_TIMEOUT_MS,
}: {
  source: () => CareersSource;
  now?: () => number;
  timeoutMs?: number;
}) {
  let cached: { jobs: CareerJob[]; fetchedAt: number } | undefined;
  let failure: { at: number; error: unknown } | undefined;
  let inflight: Promise<CareerJob[]> | undefined;
  let warmTimer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;

  async function fetchOpenings(signal: AbortSignal): Promise<CareerJob[]> {
    const jobs: CareerJob[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const response = await source().search(
        {
          employers: [config.clarity.careersEmployer],
          sourceDomains: config.clarity.careersSourceDomains,
          limit: PAGE_SIZE,
          cursor,
        },
        { signal },
      );
      jobs.push(...response.data.filter(isOxyOpening).map(toCareerJob));
      cursor = response.nextCursor;
      if (!cursor) break;
    }
    return jobs;
  }

  /** One read at a time, shared by everyone waiting for it. */
  function refresh(): Promise<CareerJob[]> {
    inflight ??= withDeadline(timeoutMs, fetchOpenings)
      .then((jobs) => {
        cached = { jobs, fetchedAt: now() };
        failure = undefined;
        return jobs;
      })
      .catch((error: unknown) => {
        failure = { at: now(), error };
        console.error('[careers] Clarity job search failed:', error);
        throw new CareersUnavailableError({ cause: error });
      })
      .finally(() => {
        inflight = undefined;
      });
    return inflight;
  }

  const coolingDown = () => failure !== undefined && now() - failure.at < RETRY_COOLDOWN_MS;

  /** The held list, when it is young enough to answer with. */
  function usable(): CareerJob[] | undefined {
    if (!cached) return undefined;
    const age = now() - cached.fetchedAt;
    if (age < CACHE_TTL_MS) return cached.jobs;
    if (age >= STALE_MAX_MS) return undefined;
    return cached.jobs.length > 0 || !failure ? cached.jobs : undefined;
  }

  /** Oxy's open roles, in Clarity's order. */
  async function list(): Promise<CareerJob[]> {
    const held = usable();
    if (held && cached) {
      const expired = now() - cached.fetchedAt >= CACHE_TTL_MS;
      // The failure is already logged; this visitor has their answer.
      if (expired && !coolingDown()) void refresh().catch(() => undefined);
      return held;
    }
    if (!inflight && coolingDown()) throw new CareersUnavailableError({ cause: failure?.error });
    return refresh();
  }

  /** One open role, or null when it is not an active Oxy opening. */
  async function get(id: string): Promise<CareerJob | null> {
    const listed = usable()?.find((job) => job.id === id);
    if (listed && cached && now() - cached.fetchedAt < CACHE_TTL_MS) return listed;
    try {
      const job = await withDeadline(timeoutMs, (signal) => source().get(id, { signal }));
      return isOxyOpening(job) ? toCareerJob(job) : null;
    } catch (error) {
      if (error instanceof ClarityError && error.status === 404) return null;
      if (listed) return listed;
      throw new CareersUnavailableError({ cause: error });
    }
  }

  /**
   * Read the list before anyone asks, and keep trying until one read succeeds,
   * so a visitor to a new task does not wait on (or fail with) Clarity.
   */
  function warm(delayMs = RETRY_COOLDOWN_MS): void {
    if (closed || cached) return;
    void refresh().catch(() => {
      if (closed) return;
      warmTimer = setTimeout(() => warm(Math.min(delayMs * 2, WARM_RETRY_MAX_MS)), delayMs);
      warmTimer.unref?.();
    });
  }

  function close(): void {
    closed = true;
    clearTimeout(warmTimer);
  }

  return { list, get, warm: () => warm(), close };
}

export type CareersFeed = ReturnType<typeof createCareersFeed>;

export const careersFeed = createCareersFeed({ source: () => clarity().jobs });

export const listCareerJobs = (): Promise<CareerJob[]> => careersFeed.list();

export const getCareerJob = (id: string): Promise<CareerJob | null> => careersFeed.get(id);

/** Release the product transport during process shutdown. */
export function closeCareerJobsClient(): void {
  careersFeed.close();
  client?.dispose();
  client = undefined;
}
