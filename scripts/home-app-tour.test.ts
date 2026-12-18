import { describe, expect, test } from 'bun:test';
import { activeChapter, chapters, tourTravel } from '../src/components/homepage/homeAppTour';
import { featuredApps } from '../src/components/homepage/homeProducts';

describe('Home phone tour', () => {
  test('each selector opens the correct screen at rest, even with scroll rounding', () => {
    expect(chapters).toHaveLength(featuredApps.length);
    const pixel = 1 / (tourTravel * 6.08);
    for (const [index, { anchor, from, to, end }] of chapters.entries()) {
      expect(activeChapter(anchor + pixel)).toBe(index);
      expect(activeChapter(anchor - pixel)).toBe(index);
      expect(anchor + pixel).toBeLessThan(from);
      expect(from).toBeLessThan(to);
      expect(to).toBeLessThan(end);
    }
  });

  test('each internal action finishes before the next swipe in either direction', () => {
    for (const [index, { from, to, end }] of chapters.entries()) {
      expect(activeChapter(from)).toBe(index);
      expect(activeChapter(to)).toBe(index);
      expect(activeChapter(end)).toBe(Math.min(index + 1, chapters.length - 1));
      expect(activeChapter(end - 0.001)).toBe(index);
      expect(activeChapter((to + from) / 2)).toBe(index);
    }
    expect(chapters.at(-1)?.end).toBe(1);
    expect(activeChapter(1)).toBe(chapters.length - 1);
    expect(activeChapter(0)).toBe(0);
  });

  test('small reversals at a boundary keep the current app in both directions', () => {
    for (const [index, { end }] of chapters.slice(0, -1).entries()) {
      const next = index + 1;
      const jitter = [1, -1, 3, -2, 1, -3, 0].map((delta) => end + delta / tourTravel);
      for (const previous of [index, next]) {
        for (const p of jitter) expect(activeChapter(p, previous)).toBe(previous);
      }
      expect(activeChapter(chapters[next].from, index)).toBe(next);
      expect(activeChapter(chapters[index].to, next)).toBe(index);
    }
  });

  test('tapping an icon skips directly from every other app even with scroll rounding', () => {
    const pixel = 1 / (tourTravel * 6.08);
    for (const [target, { anchor }] of chapters.entries()) {
      for (const previous of chapters.keys()) {
        expect(activeChapter(anchor - pixel, previous)).toBe(target);
        expect(activeChapter(anchor + pixel, previous)).toBe(target);
      }
    }
  });
});
