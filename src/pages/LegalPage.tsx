import { Fragment, useEffect, useMemo, type MouseEvent } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { errorStatus } from '../api/client';
import { usePage } from '../api/hooks';
import { sanitizeCmsHtml } from '../lib/sanitizeCmsHtml';
import { canonicalHref } from '../lib/canonicalPath';
import { DEFAULT_LOCALE, useTranslation } from '../lib/i18n';
import { localeFromPath } from '../lib/i18n/locale-preference';
import { useNavigate } from '../lib/navigation';
import {
  hasLegalTranslation,
  LEGAL_DOCUMENTS,
  legalTranslationNotice,
  localizeLegalHref,
  retiredLegalAnchor,
} from '../lib/transparency';
import TransparencyDocument from '../components/slices/TransparencyDocument';
import { articleMdxComponents } from '../components/slices/articleMdxComponents';
import { ARTICLE_BLOCK } from '../components/slices/articleBlock';
import type { TocEntry } from '../components/slices/ArticleToc';
import NotFoundPage from './NotFoundPage';

const { h2: Heading, h3: Subheading, p: Paragraph } = articleMdxComponents;

function LegalDocument({ document }: { document: (typeof LEGAL_DOCUMENTS)[number] }) {
  const { t, locale, setLocale } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  // The language of the text itself: English wherever there is no translation.
  const contentLocale = hasLegalTranslation(document.slug, locale) ? locale : DEFAULT_LOCALE;
  const notice = legalTranslationNotice(document.slug, locale);
  const original = notice === 'spanishOriginal' ? 'es' : DEFAULT_LOCALE;
  const originalHref = canonicalHref(
    `${original === DEFAULT_LOCALE ? '' : `/${original}`}/transparency/legal/${document.slug}`,
  )!;
  const readOriginal = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    // Remember the choice: a bare URL otherwise keeps the reader's language.
    event.preventDefault();
    setLocale(original);
  };
  // Keep CMS identifiers stable: the public URL does not change the stored page.
  const { data, error, isPending, refetch } = usePage(`legal-${document.slug}`);
  const { sections, entries } = useMemo(() => {
    const entries: TocEntry[] = [];
    const sections = [...(data?.sections ?? [])]
      .sort((a, b) => a.order - b.order)
      .map((section, index) => {
        const id = `section-${index + 1}`;
        if (section.heading) entries.push({ id, label: section.heading, level: 2 });
        if (section.subheading)
          entries.push({ id: `${id}-subheading`, label: section.subheading, level: 3 });
        let html = sanitizeCmsHtml(section.content ?? '');
        if (typeof DOMParser !== 'undefined') {
          const body = new DOMParser().parseFromString(html, 'text/html').body;
          body.querySelectorAll('h2, h3, h4').forEach((heading, headingIndex) => {
            heading.id = `${id}-heading-${headingIndex + 1}`;
            entries.push({
              id: heading.id,
              label: heading.textContent ?? '',
              level: Number(heading.tagName.slice(1)),
            });
          });
          body.querySelectorAll('a[href]').forEach((link) => {
            link.setAttribute(
              'href',
              localizeLegalHref(canonicalHref(link.getAttribute('href')!)!, contentLocale),
            );
          });
          html = body.innerHTML;
        }
        return { ...section, id, html };
      });
    return { sections, entries };
  }, [data?.sections, contentLocale]);

  useEffect(() => {
    if (sections.length === 0 || !window.location.hash) return;
    // The CMS headings mount after the browser's initial fragment navigation.
    const id = window.location.hash.slice(1);
    // The opening HTML can still carry these same anchors as React commits.
    const target = window.document.getElementById('root')?.querySelector(`#${CSS.escape(id)}`);
    if (target) {
      target.scrollIntoView({ block: 'start' });
      return;
    }
    const moved = retiredLegalAnchor(document.slug, id);
    if (!moved) return;
    const pathLocale = localeFromPath(location.pathname);
    const next =
      pathLocale && hasLegalTranslation(document.slug, pathLocale) ? pathLocale : moved.locale;
    navigate(`/${next}/transparency/legal/${document.slug}${location.search}#${moved.anchor}`, {
      replace: true,
    });
  }, [sections, document.slug, location.pathname, location.search, navigate]);
  // A 404 means the CMS holds no page for this document yet (not published),
  // which is a state of its own; only other failures are a load error.
  const loadFailed = error !== null && errorStatus(error) !== 404;
  const title = data?.title || document.title;

  return (
    <TransparencyDocument
      canonicalPath={`/transparency/legal/${document.slug}`}
      title={title}
      eyebrow={t('legalDocument.eyebrow')}
      description={data?.description || document.description}
      entries={entries}
      readingTools={sections.length > 0}
      cta={{
        title: t('legalDocument.ctaTitle'),
        label: t('legalDocument.ctaLabel'),
        href: '/transparency/legal/',
      }}
    >
      {notice && sections.length > 0 && (
        <div
          data-legal-translation-notice
          className={`${ARTICLE_BLOCK} mb-8 w-full min-w-0 rounded-2xl border border-border px-5 py-4 text-body-sm text-muted-foreground`}
        >
          {t(`legalDocument.${notice}`)}{' '}
          <a
            className="text-primary underline"
            href={originalHref}
            hrefLang={original}
            onClick={readOriginal}
          >
            {t(`legalDocument.${original === 'es' ? 'readSpanish' : 'readEnglish'}`)}
          </a>
        </div>
      )}
      {isPending ? (
        <Paragraph>
          <span role="status" data-route-body-loading>
            {t('legalDocument.loading')}
          </span>
        </Paragraph>
      ) : sections.length > 0 ? (
        sections.map((section) => (
          <Fragment key={section.id}>
            {section.heading && <Heading id={section.id}>{section.heading}</Heading>}
            {section.subheading && (
              <Subheading id={`${section.id}-subheading`}>{section.subheading}</Subheading>
            )}
            {section.content && (
              <div
                lang={contentLocale}
                dir={contentLocale === locale ? undefined : 'ltr'}
                className={`${ARTICLE_BLOCK} w-full min-w-0 text-blog-body text-foreground [&_p]:mt-4 [&_a]:text-primary [&_a]:underline [&_h2]:scroll-m-24 [&_h2]:pt-12 [&_h2]:pb-4 [&_h2]:text-subheading-3 [&_h2]:text-primary [&_h3]:scroll-m-24 [&_h3]:pt-8 [&_h3]:pb-4 [&_h3]:text-body-1 [&_h4]:scroll-m-24 [&_h4]:pt-6 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:ps-5 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:ps-5 [&_li]:mb-2 [&_table]:block [&_table]:overflow-x-auto [&_td]:border [&_td]:border-border [&_td]:p-3 [&_th]:border [&_th]:border-border [&_th]:p-3`}
                dangerouslySetInnerHTML={{ __html: section.html }}
              />
            )}
          </Fragment>
        ))
      ) : loadFailed ? (
        <>
          <Heading>{t('legalDocument.unavailableTitle')}</Heading>
          <Paragraph>
            {t('legalDocument.unavailableBody')}{' '}
            <a className="text-primary underline" href="mailto:legal@oxy.so">
              legal@oxy.so
            </a>
            .
          </Paragraph>
          <div className={`${ARTICLE_BLOCK} mt-6`}>
            <button
              type="button"
              className="cursor-pointer rounded-full border border-border px-5 py-3 text-b3 hover:bg-muted"
              onClick={() => void refetch()}
            >
              {t('legalDocument.retry')}
            </button>
          </div>
        </>
      ) : (
        <>
          <Heading>{t('legalDocument.pendingTitle')}</Heading>
          <Paragraph>{t('legalDocument.pendingBody')}</Paragraph>
          <Paragraph>
            {t('legalDocument.pendingContact')}{' '}
            <a className="text-primary underline" href="mailto:legal@oxy.so">
              legal@oxy.so
            </a>
            .
          </Paragraph>
        </>
      )}
    </TransparencyDocument>
  );
}

export default function LegalPage() {
  const { section } = useParams<{ section: string }>();
  const document = LEGAL_DOCUMENTS.find(({ slug }) => slug === section);
  return document ? <LegalDocument key={document.slug} document={document} /> : <NotFoundPage />;
}
