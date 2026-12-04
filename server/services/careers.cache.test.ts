import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import type { AddressInfo } from 'node:net';
import { ClarityError, type JobPosting } from '@clarity.surf/sdk';
import express from 'express';
import { createJobsRouter } from '../routes/jobs.js';
import { type CareersSource, CareersUnavailableError, createCareersFeed } from './careers.js';

/* What a visitor gets when Clarity is slow or failing: the last good list at
   once, or an honest error. Never a long hang, and never "no roles" made up
   from a failed read. */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

function listing(id: string): JobPosting {
  return {
    id,
    employer: { name: 'Oxy' },
    status: 'active',
    source: { domain: 'mention.earth' },
  } as JobPosting;
}

type Answer = JobPosting[] | Error | 'hang';

/** A feed over a scripted Clarity and a hand-moved clock. */
function scripted(...answers: Answer[]) {
  const clock = { now: 0 };
  const calls = { search: 0, get: 0, signals: [] as AbortSignal[] };
  const next = async (signal?: AbortSignal): Promise<JobPosting[]> => {
    if (signal) calls.signals.push(signal);
    const answer = answers.length > 1 ? answers.shift()! : answers[0]!;
    if (answer === 'hang') return new Promise<never>(() => {});
    if (answer instanceof Error) throw answer;
    return answer;
  };
  const source = {
    search: async (_request: unknown, options?: { signal?: AbortSignal }) => {
      calls.search += 1;
      return { data: await next(options?.signal), mode: 'lexical' };
    },
    get: async (id: string, options?: { signal?: AbortSignal }) => {
      calls.get += 1;
      return (await next(options?.signal)).find((job) => job.id === id)!;
    },
  } as unknown as CareersSource;
  const feed = createCareersFeed({ source: () => source, now: () => clock.now, timeoutMs: 20 });
  return { feed, clock, calls };
}

/** Let a background read finish, including one that has to time out. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

const ids = (jobs: Array<{ id: string }>) => jobs.map((job) => job.id);
const down = () => new ClarityError('Search took too long', 'search_timeout', 503, 'r');

// Failed reads are logged; keep them out of the output, and put the console back.
let silenced: ReturnType<typeof spyOn> | undefined;
beforeEach(() => {
  silenced = spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => silenced?.mockRestore());

describe('the careers cache', () => {
  test('an expired list is answered at once while one read replaces it', async () => {
    const { feed, clock, calls } = scripted([listing('a')], [listing('b')]);
    expect(ids(await feed.list())).toEqual(['a']);

    clock.now = 6 * MINUTE;
    expect(ids(await feed.list())).toEqual(['a']);
    expect(ids(await feed.list())).toEqual(['a']);
    expect(calls.search).toBe(2);

    await settle();
    expect(ids(await feed.list())).toEqual(['b']);
  });

  test('a hanging Clarity is cut off, and the last good list keeps being served', async () => {
    const { feed, clock, calls } = scripted([listing('a')], 'hang');
    await feed.list();

    clock.now = HOUR;
    expect(ids(await feed.list())).toEqual(['a']);
    await settle();
    expect(calls.signals.at(-1)?.aborted).toBe(true);
    expect(ids(await feed.list())).toEqual(['a']);
    // Left alone for a while after a failure.
    expect(calls.search).toBe(2);
  });

  test('with nothing held, a failed or hanging read is an error, not an empty list', async () => {
    for (const answer of [down(), 'hang'] as const) {
      const { feed, clock, calls } = scripted(answer, [listing('a')]);
      await expect(feed.list()).rejects.toBeInstanceOf(CareersUnavailableError);
      await expect(feed.list()).rejects.toBeInstanceOf(CareersUnavailableError);
      expect(calls.search).toBe(1);

      clock.now = MINUTE;
      expect(ids(await feed.list())).toEqual(['a']);
    }
  });

  test('an empty list is not repeated once Clarity stops answering', async () => {
    const { feed, clock } = scripted([], down());
    expect(await feed.list()).toEqual([]);

    clock.now = 6 * MINUTE;
    expect(await feed.list()).toEqual([]);
    await settle();
    await expect(feed.list()).rejects.toBeInstanceOf(CareersUnavailableError);
  });

  test('a day-old list is too old to stand in', async () => {
    const { feed, clock } = scripted([listing('a')], down());
    await feed.list();

    clock.now = 24 * HOUR;
    await expect(feed.list()).rejects.toBeInstanceOf(CareersUnavailableError);
  });

  test('a single role falls back to the held list, and 404 stays a 404', async () => {
    const { feed, clock } = scripted(
      [listing('a')],
      down(),
      down(),
      new ClarityError('gone', 'job_not_found', 404, 'r'),
    );
    await feed.list();

    clock.now = 6 * MINUTE;
    expect(await feed.get('a')).toMatchObject({ id: 'a' });
    await expect(feed.get('unknown')).rejects.toBeInstanceOf(CareersUnavailableError);
    expect(await feed.get('a')).toBeNull();
  });

  test('warming reads the list before the first visitor', async () => {
    const { feed, calls } = scripted([listing('a')]);
    feed.warm();
    await settle();
    expect(ids(await feed.list())).toEqual(['a']);
    expect(calls.search).toBe(1);
    feed.close();
  });
});

describe('the jobs route', () => {
  test('answers 503 with Retry-After when there is nothing to serve', async () => {
    const { feed } = scripted(down());
    const server = express().use('/api/jobs', createJobsRouter(feed)).listen(0);
    try {
      const { port } = server.address() as AddressInfo;
      for (const path of ['/api/jobs', '/api/jobs/a']) {
        const response = await fetch(`http://127.0.0.1:${port}${path}`);
        expect(response.status).toBe(503);
        expect(response.headers.get('retry-after')).toBe('30');
        expect(await response.json()).toEqual({ error: 'Open roles are temporarily unavailable' });
      }
    } finally {
      server.close();
    }
  });
});
