import { describe, expect, test } from 'bun:test';
import { marketingCanvasClass, siteLayout } from '../src/lib/marketingCanvas';

describe('marketing opening surfaces', () => {
  test('keeps FairCoin white on both host route trees and locale mirrors', () => {
    for (const path of [
      '/faircoin',
      '/faircoin/',
      '/es/faircoin/bridge/',
      '/ca/faircoin/',
      '/faircoin/buy/',
      '/es/faircoin/buy/',
    ]) {
      expect(marketingCanvasClass(path)).toBe('faircoin-editorial bg-card');
    }
    expect(marketingCanvasClass('/', true)).toBe('faircoin-editorial bg-card');
    expect(marketingCanvasClass('/bridge/', true)).toBe('faircoin-editorial bg-card');
    expect(marketingCanvasClass('/buy/', true)).toBe('faircoin-editorial bg-card');
    expect(marketingCanvasClass('/es/buy/', true)).toBe('faircoin-editorial bg-card');
  });
  test('gives the wallet its own opening on both domains', () => {
    for (const lang of ['', '/es', '/ca']) {
      expect(marketingCanvasClass(lang + '/faircoin/wallet/')).toBe(
        'faircoin-editorial-dark bg-surface',
      );
      expect(marketingCanvasClass(lang + '/wallet/', true)).toBe(
        'faircoin-editorial-dark bg-surface',
      );
    }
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

test('localized landings share the editorial width without changing wide pages', () => {
  for (const path of ['/', '/company/news/', '/es/ai/', '/ca/faircoin/participate/', '/bridge/']) {
    expect(siteLayout(path)).toBe('editorial');
  }
  for (const path of [
    '/newsroom/',
    '/es/horizon/',
    '/bloom',
    '/ca/mercaria/',
    '/developers/docs/api/',
    '/apps/allo/',
    '/one/',
    '/es/one/',
    '/ca/one/',
  ]) {
    expect(siteLayout(path)).toBe('wide');
  }
});
