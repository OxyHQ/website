import { type LocaleDict, type LocaleNode, type TranslateFn, interpolate } from './types';

/** Resolve a dotted key against a locale dictionary; array nodes take an index segment (`rows.0.1`). */
export function lookup(dict: LocaleDict | undefined, key: string): string | undefined {
  if (!dict) return undefined;
  const parts = key.split('.');
  let node: LocaleNode | LocaleNode[] | undefined = dict;
  for (const part of parts) {
    if (Array.isArray(node)) {
      const idx = Number.parseInt(part, 10);
      if (!Number.isInteger(idx)) return undefined;
      node = node[idx];
    } else if (node && typeof node === 'object') {
      node = (node as Record<string, LocaleNode | LocaleNode[]>)[part];
    } else {
      return undefined;
    }
  }
  return typeof node === 'string' ? node : undefined;
}

/**
 * The `t` the app uses: the active dictionary, then the fallback (English),
 * then the key itself. The provider and the tests build it the same way, so a
 * test reads exactly what a visitor would.
 */
export function createTranslator(dict: LocaleDict, fallback: LocaleDict): TranslateFn {
  return (key, vars) => {
    const fromActive = lookup(dict, key);
    if (fromActive != null) return interpolate(fromActive, vars);
    const fromFallback = lookup(fallback, key);
    if (fromFallback != null) return interpolate(fromFallback, vars);
    return key;
  };
}
