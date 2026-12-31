import type { Locale } from '../src/lib/i18n/types';

export type Dictionary = Record<string, unknown>;

export async function dictionary(locale: Locale): Promise<Dictionary> {
  return (await import(`../src/lib/i18n/locales/${locale}`)).default as Dictionary;
}

/** `a.b.0.c` → leaf string, for strings and arrays of strings. */
export function flatten(node: unknown, path = ''): Map<string, string> {
  const out = new Map<string, string>();
  if (typeof node === 'string') out.set(path, node);
  else if (Array.isArray(node))
    node.forEach((child, index) => {
      for (const [key, value] of flatten(child, path ? `${path}.${index}` : `${index}`))
        out.set(key, value);
    });
  else if (node && typeof node === 'object')
    for (const [key, child] of Object.entries(node))
      for (const [childKey, value] of flatten(child, path ? `${path}.${key}` : key))
        out.set(childKey, value);
  return out;
}

export const placeholders = (text: string) =>
  [...text.matchAll(/\{[A-Za-z]+\}/g)].map((match) => match[0]).sort();
