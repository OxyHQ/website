import { expect, test } from 'bun:test';
import { lowercaseProfilePath } from '../src/lib/profilePath';

test.each([
  ['/u/Nate', '/u/nate/'],
  ['/u/Nate/', '/u/nate/'],
  ['/u/LuisSantos/followers', '/u/luissantos/followers/'],
  ['/u/ABC_def-1/following/', '/u/abc_def-1/following/'],
  // An escape decodes before it is compared, and is encoded again after.
  ['/u/N%61te', '/u/nate/'],
])('%s goes to %s', (asked, canonical) => {
  expect(lowercaseProfilePath(asked)).toBe(canonical);
});

test.each([
  '/u/nate',
  '/u/nate/followers',
  '/u/n%61te',
  '/newsroom/Some-Post',
  '/u/Nate/likes',
  '/u/',
  '/u/%E0%A4%A',
  '/apps/Syra',
])('%s is left alone', (asked) => {
  expect(lowercaseProfilePath(asked)).toBeNull();
});
