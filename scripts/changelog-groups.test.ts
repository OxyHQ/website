import { describe, expect, test } from 'bun:test';
import { groupReleases, releaseDay, releaseLabel } from '../src/components/changelog/releases';
import type { StaticChangelogEntry } from '../src/content/changelog-loader';

const latest: StaticChangelogEntry = {
  _id: 'gh-4',
  title: '@oxy.so/bloom-language-compiler 1.21.0',
  content: 'Fixes token highlighting.',
  tags: ['compiler'],
  date: '2026-12-01T00:05:00Z',
  items: [],
  media: null,
  repoOwner: 'OxyHQ',
  repoName: 'Bloom',
  repoDisplayName: 'Bloom',
  githubReleaseId: 4,
  htmlUrl: 'https://github.com/OxyHQ/Bloom/releases/tag/v1.21.0',
  tagName: 'v1.21.0',
};
const sdk = {
  ...latest,
  _id: 'gh-3',
  title: '@oxy.so/core 7.73.0',
  repoName: 'OxyHQServices',
  repoDisplayName: 'Oxy SDK',
};
const patch = { ...latest, _id: 'gh-2', title: '@oxy.so/bloom-language-compiler 1.20.0' };
const previous = { ...latest, _id: 'gh-1', date: '2026-12-01T01:05:00+02:00' };
const notes = [latest, sdk, patch, previous];

describe('changelog archive', () => {
  test('groups an interleaved feed by UTC day and product, preserving the release order', () => {
    const { days, count } = groupReleases(notes, '', '', '');
    expect(count).toBe(4);
    expect(days.map((day) => day.date)).toEqual(['2026-12-01', '2026-11-30']);
    expect(days[0].products.get('OxyHQ/Bloom')).toEqual([latest, patch]);
    expect(days[0].products.get('OxyHQ/OxyHQServices')).toEqual([sdk]);
    expect(releaseDay(previous)).toBe('2026-11-30');
  });
  test('intersects month, product and case-insensitive search before collecting groups', () => {
    const { days, count } = groupReleases(notes, 'OxyHQ/Bloom', '2026-12', '  TOKEN  1.20  ');
    expect(count).toBe(1);
    expect(days[0].products.get('OxyHQ/Bloom')).toEqual([patch]);
    expect(groupReleases(notes, '', '2026-11', 'Oxy SDK')).toEqual({ days: [], count: 0 });
  });
  test('keeps a single release title intact, summarizing repeated patches once', () => {
    expect(releaseLabel([latest])).toBe(latest.title);
    expect(releaseLabel([latest, patch, { ...latest, title: '@oxy.so/bloom 24.1.0' }])).toBe(
      'Language compiler · Bloom',
    );
  });
});
