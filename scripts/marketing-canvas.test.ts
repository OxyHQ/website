import { describe, expect, test } from 'bun:test';
import { marketingCanvasClass } from '../src/lib/marketingCanvas';

describe('marketing opening surfaces', () => {
  test('keeps FairCoin white on both host route trees and locale mirrors', () => {
    for (const path of [
      '/faircoin',
      '/faircoin/',
      '/es/faircoin/wallet/',
      '/ca/faircoin/',
      '/faircoin/buy/',
      '/es/faircoin/buy/',
    ]) {
      expect(marketingCanvasClass(path)).toBe('faircoin-editorial bg-card');
    }
    expect(marketingCanvasClass('/', true)).toBe('faircoin-editorial bg-card');
    expect(marketingCanvasClass('/wallet/', true)).toBe('faircoin-editorial bg-card');
    expect(marketingCanvasClass('/buy/', true)).toBe('faircoin-editorial bg-card');
    expect(marketingCanvasClass('/es/buy/', true)).toBe('faircoin-editorial bg-card');
  });
  test('uses the scene surface for localized scroll landings', () => {
    expect(marketingCanvasClass('/es/mention/')).toBe('mention-theme mention-opening');
    expect(marketingCanvasClass('/ca/homiio/')).toBe('homiio-landing-theme bg-secondary');
    expect(marketingCanvasClass('/apps/mention/')).toBe('');
  });

  test('isolates Horizon without recolouring the Oxy home or unrelated routes', () => {
    expect(marketingCanvasClass('/horizon/')).toBe('oxy-ecosystem bg-background');
    for (const path of ['/', '/old/', '/wallet/', '/buy/', '/horizon/missing/', '/xx/faircoin/']) {
      expect(marketingCanvasClass(path)).toBe('');
    }
  });
});
