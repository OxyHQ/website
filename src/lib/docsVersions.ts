import { SUPPORTED_LOCALES } from './i18n/types';

/**
 * The release each versioned docs package answers to today.
 *
 * A package's docs URLs carry its version (`/developers/docs/bloom/24.5.0/…`),
 * so every release the site stops publishing leaves URLs behind that search
 * engines and other sites still hold. Bloom 9.0.0 and 23.9.1 had a full API
 * reference at `…/api/…`; the build now writes one only for the current release.
 *
 * When a package moves to a new release, change its entry here. A retired
 * version's URL then reaches the same page on the current one, where that page
 * exists (`retiredDocsTarget`, applied by the edge middleware). It must match
 * the release `docs-registry.json` pins; `scripts/docs-versions.test.ts`
 * fails when the two differ.
 */
export const CURRENT_DOCS_VERSIONS: Readonly<Record<string, string>> = {
  bloom: '24.5.0',
};

const RELEASE = /^\d+\.\d+\.\d+$/;

export interface RetiredDocsPath {
  /** The URL as it was asked for, with no language prefix, as a document path. */
  requested: string;
  /** The same page on the package's current release, as a document path. */
  current: string;
}

/**
 * The page a retired-version docs URL stands for on the current release, or
 * `null` for any other path.
 *
 * Only the version segment changes. The documents have no translated copy, so a
 * language prefix is dropped rather than carried into the target: the
 * redirect lands on the bare URL in one hop. Whether that page exists is for
 * the caller to establish, because only the deployed site knows.
 */
export function retiredDocsPath(pathname: string): RetiredDocsPath | null {
  const segments = pathname.split('/').filter(Boolean);
  if (SUPPORTED_LOCALES.some((code) => code === segments[0])) segments.shift();
  const [area, section, project, version, ...rest] = segments;
  if (area !== 'developers' || section !== 'docs' || !project || !version) return null;
  const current = Object.hasOwn(CURRENT_DOCS_VERSIONS, project)
    ? CURRENT_DOCS_VERSIONS[project]
    : undefined;
  if (!current || !RELEASE.test(version) || version === current) return null;
  const tail = rest.length > 0 ? `${rest.join('/')}/` : '';
  return {
    requested: `/developers/docs/${project}/${version}/${tail}`,
    current: `/developers/docs/${project}/${current}/${tail}`,
  };
}
