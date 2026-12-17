import { describe, expect, test } from 'bun:test';
import { advanceTour, chapters, tourDestination } from '../src/components/mention/tour';

describe('Mention scroll choreography', () => {
  test('direct links, the moving feed and the finale keep their original coordinates', () => {
    for (const p of [0, 0.23, 0.48, 0.85, ...chapters.map((c) => c.anchor), 3.8, 4]) {
      expect(tourDestination(p, 0)).toBe(p);
    }
  });

  test('releasing midway completes the action even at low frame rates', () => {
    const stops = [0.98, 1.23, 1.69, 2.11, 2.58, 3, 3.25, 3.44];
    const inputs = [0.95, 1.043, 1.39, 1.795, 2.495, 2.76, 3.125, 3.35];
    for (const hz of [30, 60, 120]) {
      let current = 0.9;
      for (const [i, input] of inputs.entries()) {
        const target = tourDestination(input, current);
        expect(target).toBe(stops[i]);
        for (let frame = 0; frame < 2 * hz && current !== target; frame++) {
          const next = advanceTour(current, target, input, 1000 / hz);
          expect(next).toBeGreaterThan(current);
          expect(next).toBeLessThanOrEqual(target);
          current = next;
        }
        expect(current).toBe(target);
      }
    }
  });

  test('a tiny reversal does not replay the sheet; a real reversal changes direction immediately', () => {
    expect(tourDestination(1.346, 1.69)).toBe(1.69);
    const target = tourDestination(1.31, 1.69);
    expect(target).toBe(1.23);
    const halfway = advanceTour(1.39, 1.69, 1.4, 16);
    const reverse = advanceTour(halfway, target, 1.31, 16);
    expect(reverse).toBeLessThan(halfway);
    expect(reverse).toBeGreaterThan(target);
    expect(advanceTour(reverse, 1.69, 1.41, 16)).toBeGreaterThan(reverse);
  });

  test('no overshoot on the way back, even after a long frame', () => {
    let current = 3.44;
    for (const { anchor } of [...chapters].reverse()) {
      for (let frame = 0; frame < 120 && current !== anchor; frame++) {
        const next = advanceTour(current, anchor, anchor, frame ? 16 : 2500);
        expect(next).toBeLessThan(current);
        expect(next).toBeGreaterThanOrEqual(anchor);
        current = next;
      }
      expect(current).toBe(anchor);
    }
  });
});
