import { describe, expect, test } from 'bun:test';
import { lowercaseProfilePath, normalizeUsername, profilePath } from '../src/lib/username';

describe('usernames are all-lowercase', () => {
  test('normalizeUsername lowercases', () => {
    expect(normalizeUsername('Nate')).toBe('nate');
    expect(normalizeUsername('nate_1.x')).toBe('nate_1.x');
  });

  test('profilePath always carries the lowercase username', () => {
    expect(profilePath('Nate')).toBe('/u/nate');
    expect(profilePath('NATE', 'followers')).toBe('/u/nate/followers');
    expect(profilePath('Nate', 'following')).toBe('/u/nate/following');
  });
});

describe('lowercaseProfilePath', () => {
  test('lowercases only the username segment', () => {
    expect(lowercaseProfilePath('/u/Nate')).toBe('/u/nate');
    expect(lowercaseProfilePath('/u/NATE/')).toBe('/u/nate/');
    expect(lowercaseProfilePath('/u/Nate/followers')).toBe('/u/nate/followers');
    expect(lowercaseProfilePath('/u/Nate/following/')).toBe('/u/nate/following/');
  });

  test('keeps a locale prefix', () => {
    expect(lowercaseProfilePath('/es/u/Nate')).toBe('/es/u/nate');
    expect(lowercaseProfilePath('/es/u/Nate/followers/')).toBe('/es/u/nate/followers/');
  });

  test('reads a percent-encoded capital as the capital it is', () => {
    expect(lowercaseProfilePath('/u/%4Eate')).toBe('/u/nate');
  });

  test('leaves lowercase profiles and other paths alone', () => {
    expect(lowercaseProfilePath('/u/nate')).toBeNull();
    expect(lowercaseProfilePath('/u/nate/followers/')).toBeNull();
    expect(lowercaseProfilePath('/es/u/nate/')).toBeNull();
    expect(lowercaseProfilePath('/U/Nate')).toBeNull();
    expect(lowercaseProfilePath('/u')).toBeNull();
    expect(lowercaseProfilePath('/u/')).toBeNull();
    expect(lowercaseProfilePath('/newsroom/Some-Post')).toBeNull();
    expect(lowercaseProfilePath('/apps/Mention')).toBeNull();
  });

  test('ignores malformed percent-encoding', () => {
    expect(lowercaseProfilePath('/u/%E0%A4%A')).toBeNull();
  });
});
