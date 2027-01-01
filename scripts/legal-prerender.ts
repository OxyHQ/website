/**
 * The static document of a legal page, in English or in one of its translated
 * locales, from the files in `content/legal/`.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { canonicalHref } from '../src/lib/canonicalPath';
import { localizeHref } from '../src/lib/localizedLinks';
import { DEFAULT_LOCALE, LOCALE_DISPLAY, type Locale } from '../src/lib/i18n/types';
import type { Translations } from '../src/lib/i18n/locales/en';
import { hasLegalTranslation, legalTranslationNotice } from '../src/lib/transparency';
import { escapeHtml } from './escape-html';

export interface LegalPublication {
  title: string;
  description: string;
  sections: Array<{ order: number; heading: string; content: string }>;
}

const LEGAL_DIR = path.resolve(import.meta.dir, '..', 'content', 'legal');

export async function readLegalPublication(
  slug: string,
  locale: string,
): Promise<LegalPublication> {
  const folder = locale === DEFAULT_LOCALE ? LEGAL_DIR : path.join(LEGAL_DIR, locale);
  return JSON.parse(await readFile(path.join(folder, `${slug}.cms.json`), 'utf8'));
}

export function renderLegalPublication({
  publication,
  slug,
  locale,
  mirroredLocales,
  copy,
}: {
  publication: LegalPublication;
  slug: string;
  locale: Locale;
  /** Locales this build writes `/<code>/…` documents for. */
  mirroredLocales: readonly Locale[];
  copy: Translations['legalDocument'];
}): string {
  const bare = `/transparency/legal/${slug}/`;
  const urlFor = (code: string) => (code === DEFAULT_LOCALE ? bare : `/${code}${bare}`);
  const sections = [...publication.sections].sort((a, b) => a.order - b.order);
  const body = sections
    .map((section, index) => {
      const id = `section-${index + 1}`;
      let headingIndex = 0;
      // The approved publication supplies the HTML for this static snapshot.
      const content = section.content
        .replace(
          /<(h[234])>/gi,
          (_, tag: string) => `<${tag} id="${id}-heading-${++headingIndex}">`,
        )
        .replace(
          /(<a href=")([^"]+)(")/gi,
          (_, start: string, href: string, end: string) =>
            `${start}${localizeHref(canonicalHref(href)!, locale === DEFAULT_LOCALE ? null : locale)}${end}`,
        );
      return `<section class="mt-10"><h2 id="${id}" class="scroll-m-6 text-subheading-3">${escapeHtml(section.heading)}</h2>${content}</section>`;
    })
    .join('');

  // Without JavaScript there is no language picker: link the other versions.
  const codes = [
    DEFAULT_LOCALE,
    ...mirroredLocales.filter((code) => hasLegalTranslation(slug, code)),
  ];
  const languages =
    codes.length > 1
      ? `<nav class="mt-4 flex gap-4 text-sm" aria-label="${escapeHtml(copy.languages)}">${codes
          .map((code) => {
            const name = LOCALE_DISPLAY.find((entry) => entry.code === code)?.nativeName ?? code;
            const current = code === locale ? ' aria-current="page"' : '';
            return `<a href="${urlFor(code)}" hreflang="${code}" lang="${code}"${current}>${escapeHtml(name)}</a>`;
          })
          .join('')}</nav>`
      : '';

  const notice = legalTranslationNotice(slug, locale);
  const original = notice === 'spanishOriginal' ? 'es' : DEFAULT_LOCALE;
  // Never link a version this build did not write.
  const originalLink = codes.includes(original)
    ? ` <a href="${urlFor(original)}" hreflang="${original}">${escapeHtml(notice === 'spanishOriginal' ? copy.readSpanish : copy.readEnglish)}</a>`
    : '';
  const translationNotice = notice
    ? `<p data-legal-translation-notice>${escapeHtml(copy[notice])}${originalLink}</p>`
    : '';

  return `<main><article class="mx-auto w-full max-w-[46rem] px-4 py-16 text-blog-body [&_p]:mt-4 [&_a]:text-primary [&_a]:underline [&_h3]:mt-8 [&_h3]:text-body-1 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:ps-5 [&_table]:block [&_table]:overflow-x-auto [&_td]:border [&_td]:border-border [&_td]:p-3 [&_th]:border [&_th]:border-border [&_th]:p-3"><h1 class="text-heading-responsive-lg text-text">${escapeHtml(publication.title)}</h1>${languages}${translationNotice}${body}</article></main>`;
}
