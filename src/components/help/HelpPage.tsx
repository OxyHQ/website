import { startTransition, useEffect, useMemo, useOptimistic, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { RiBookOpenLine } from '@oxy.so/bloom/icons/RiBookOpenLine';
import { RiStackLine } from '@oxy.so/bloom/icons/RiStackLine';
import { Search } from '@oxy.so/bloom/search';
import { ComposerPanel } from '@oxy.so/bloom/composer-panel';
import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { SUPPORT_EMAIL } from '../../lib/support';
import { useSupport } from '../../lib/support-context';
import { Link, useNavigate } from '../../lib/navigation';
import { useTranslation } from '../../lib/i18n';
import { markBrand } from '../../lib/trademark';
import { getHelpProductLogo } from './getHelpProductLogo';
import { HELP_CATEGORIES, loadHelpArticles } from '../../content/help-loader';
import { useHelpCmsCards } from '../../api/hooks';
import { helpCmsCategoryId, helpCmsDescription, helpCmsPath } from '../../lib/helpCms';
import type { HelpCategoryId } from '../../lib/helpCategories';
import { useHelpDictation } from './useHelpDictation';

/** One article in the lists and the search, whether it is kept in the repository or the CMS. */
interface HelpListItem {
  key: string;
  href: string;
  /** The language the article is written in. */
  locale: string;
  title: string;
  description: string;
  category: HelpCategoryId | null;
  featured: boolean;
  /** Unknown for a CMS article: a card carries no body. */
  readingMinutes?: number;
  searchText: string;
}

const normalizeSearch = (value: string) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();
const focusClasses =
  'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring';

const shortcutClasses = `flex min-h-32 flex-col items-start justify-between gap-6 rounded-2xl bg-card p-4 text-card-foreground motion-safe:transition-colors hover:bg-surface sm:p-5 ${focusClasses}`;

/** Only the article search changes the URL. The composer's text goes to the support chat, unsent. */
export default function HelpPageContent() {
  const { t, locale } = useTranslation();
  const support = useSupport();
  const { pathname, hash } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const heading = useRef<HTMLHeadingElement>(null);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  const sendingRef = useRef(false);
  const [voiceFailed, setVoiceFailed] = useState(false);
  const dictation = useHelpDictation(
    locale,
    (text) => {
      if (!sendingRef.current)
        setMessage((current) => [current.trim(), text].filter(Boolean).join(' '));
    },
    () => setVoiceFailed(true),
  );
  const query = params.get('q') ?? '';
  // The router commits a new location in a transition. Keep the input responsive
  // while it renders results, then follow the URL (including Back and Clear filters).
  const [searchText, setSearchText] = useOptimistic(query);
  const selectedTopic = HELP_CATEGORIES.find(
    (category) => category.id === (params.get('topic') ?? hash.slice(1)),
  );
  const topicName = (id: HelpCategoryId) => t(`help.categories.${id}`);
  const showAll = params.get('all') === '1';
  const filtered = !!query.trim() || !!selectedTopic || showAll;
  const cmsCards = useHelpCmsCards().data;
  const articles = useMemo<HelpListItem[]>(
    () => [
      ...loadHelpArticles(locale).map((article) => ({
        key: article.slug,
        href: `${article.locale === 'en' ? '' : `/${article.locale}`}/help/${article.slug}/`,
        locale: article.locale,
        title: article.frontmatter.title,
        description: article.frontmatter.description,
        category: article.frontmatter.category,
        featured: article.frontmatter.featured,
        readingMinutes: article.readingMinutes,
        searchText: [
          article.frontmatter.title,
          article.frontmatter.description,
          ...article.frontmatter.tags,
          article.searchText,
        ].join(' '),
      })),
      ...(cmsCards ?? []).map((article) => {
        const written = article.translatedLocales?.includes(locale) ? locale : 'en';
        return {
          key: `cms:${article.slug}`,
          href: helpCmsPath(article.slug, written),
          locale: written,
          title: article.title,
          description: helpCmsDescription({ summary: article.summary, content: '' }),
          category: helpCmsCategoryId(article),
          featured: article.featured === true,
          searchText: [article.title, article.summary, ...(article.tags ?? [])].join(' '),
        };
      }),
    ],
    [locale, cmsCards],
  );
  const terms = normalizeSearch(query).trim().split(/\s+/).filter(Boolean);
  const results = articles.filter((article) => {
    if (selectedTopic && article.category !== selectedTopic.id) return false;
    const body = normalizeSearch(article.searchText);
    return terms.every((term) => body.includes(term));
  });
  function searchArticles(value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set('q', value);
    else next.delete('q');
    startTransition(() => {
      setSearchText(value);
      navigate({ pathname, search: next.toString(), hash }, { replace: true });
    });
  }
  const topicHref = (id: string) => `${pathname}?topic=${id}#help-results`;
  useEffect(() => {
    if (selectedTopic) {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
  }, [selectedTopic]);
  const visibleArticles = filtered
    ? results
    : articles.filter((article) => article.featured).slice(0, 4);
  const articleTitle = query.trim()
    ? t('help.searchResults')
    : selectedTopic
      ? topicName(selectedTopic.id)
      : t(showAll ? 'help.allArticles' : 'help.featuredHeading');

  return (
    <div data-help-center>
      <section
        aria-labelledby="help-title"
        className="container py-16 text-center sm:py-24 lg:py-28"
      >
        <div className="mx-auto max-w-[848px]">
          <h1 id="help-title" className="text-balance text-section font-medium tracking-tight">
            {markBrand('Oxy', t('help.welcome'))[0]}
          </h1>
          <div className="mx-auto mt-7 max-w-[780px] text-start" aria-busy={sending}>
            <ComposerPanel
              testID="help-composer"
              value={message}
              placeholder={t('help.supportPrompt')}
              labels={{ message: t('help.supportPrompt'), send: t('common.submit') }}
              addMenu={[]}
              permissions={[]}
              voiceState={dictation.listening ? 'recording' : 'idle'}
              onVoiceStateChange={(next) => {
                if (sending) return;
                setVoiceFailed(false);
                dictation.setActive(next === 'recording');
              }}
              disabled={sending || !message.trim()}
              onValueChange={(value) => {
                setMessage(value);
                setSendFailed(false);
              }}
              onSubmit={async (value) => {
                if (!value.trim() || sendingRef.current) return;
                dictation.setActive(false);
                sendingRef.current = true;
                setSending(true);
                setSendFailed(false);
                try {
                  if (!(await support.open(value))) throw new Error('unavailable');
                  setMessage((current) => (current === value ? '' : current));
                } catch {
                  setSendFailed(true);
                } finally {
                  sendingRef.current = false;
                  setSending(false);
                }
              }}
            />
            {sending && (
              <p role="status" className="mt-3 text-sm text-muted-foreground">
                {t('help.openingSupport')}
              </p>
            )}
            {voiceFailed && (
              <p role="alert" className="mt-3 text-sm text-muted-foreground">
                {t('help.voiceUnavailable')}
              </p>
            )}
            {sendFailed && (
              <p role="alert" className="mt-3 text-sm text-muted-foreground">
                {t('help.supportUnavailable')}
              </p>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="help-ecosystem-title" className="container pb-16 sm:pb-24">
        <div className="mb-8 text-center">
          <h2 id="help-ecosystem-title" className="text-3xl font-medium tracking-tight sm:text-4xl">
            {t('help.ecosystemHeading')}
          </h2>
          <p className="mt-3 text-lg text-muted-foreground">{t('help.ecosystemDescription')}</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {HELP_CATEGORIES.map((category) => (
            <Link
              key={category.id}
              to={topicHref(category.id)}
              data-help-topic={category.id}
              aria-current={category.id === selectedTopic?.id ? 'true' : undefined}
              className={`${shortcutClasses} aria-current:bg-surface aria-current:ring-2 aria-current:ring-ring`}
            >
              <span
                className="flex size-10 items-center justify-center text-primary-text"
                aria-hidden
              >
                {category.id === 'getting-started' ? (
                  <RiBookOpenLine width={36} height={36} fill="currentColor" />
                ) : (
                  <img
                    src={getHelpProductLogo(category.id)}
                    alt=""
                    className="size-10 object-contain"
                  />
                )}
              </span>
              <span className="text-lg leading-heading [overflow-wrap:anywhere] xl:text-xl">
                {topicName(category.id)}
              </span>
            </Link>
          ))}
          <Link to="/one/" className={shortcutClasses}>
            <span
              aria-hidden
              className="flex size-10 items-center justify-center text-primary-text"
            >
              <RiStackLine width={36} height={36} fill="currentColor" />
            </span>
            <span className="text-lg leading-heading xl:text-xl">Oxy One</span>
          </Link>
        </div>
      </section>

      <section
        id="help-results"
        aria-labelledby="help-results-heading"
        className="scroll-mt-[var(--site-header-occlusion-bottom)] bg-surface"
      >
        <div className="container grid gap-8 py-14 md:py-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12">
          <div className="min-w-0 self-start lg:sticky lg:top-[calc(var(--site-header-occlusion-bottom)+2rem)]">
            <h2
              id="help-results-heading"
              ref={heading}
              tabIndex={-1}
              className="scroll-mt-[calc(var(--site-header-occlusion-bottom)+2rem)] text-balance text-3xl font-medium tracking-tight text-primary-text outline-none sm:text-4xl lg:text-5xl"
            >
              {articleTitle}
            </h2>
            <div className="mt-6 max-w-md">
              <Search
                label={t('help.searchPlaceholder')}
                accessibilityLabel={t('help.searchPlaceholder')}
                placeholder={t('help.searchPlaceholder')}
                value={searchText}
                onChangeText={searchArticles}
                onClearText={() => searchArticles('')}
              />
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              {filtered && (
                <p role="status" className="text-muted-foreground">
                  {query.trim() && selectedTopic && `${topicName(selectedTopic.id)} · `}
                  {t(results.length === 1 ? 'help.articleCountOne' : 'help.articleCountOther', {
                    count: results.length,
                  })}
                </p>
              )}
              <Link
                to={filtered ? `${pathname}#help-results` : `${pathname}?all=1#help-results`}
                className={`inline-flex min-h-11 items-center gap-2 font-medium text-primary-text underline underline-offset-4 ${focusClasses}`}
              >
                {t(filtered ? 'help.clearFilters' : 'help.allArticles')}
              </Link>
            </div>
          </div>
          {visibleArticles.length ? (
            <ul className="min-w-0 divide-y divide-border">
              {visibleArticles.map((article) => (
                <li key={article.key} className="first:[&_a]:pt-0">
                  <Link
                    to={article.href}
                    data-help-result={filtered ? true : undefined}
                    className={`group flex items-center justify-between gap-5 rounded-sm py-6 ${focusClasses}`}
                  >
                    <div className="min-w-0 [overflow-wrap:anywhere]">
                      <h3
                        lang={article.locale}
                        className="text-xl font-medium leading-heading group-hover:underline group-hover:underline-offset-4 sm:text-2xl"
                      >
                        {article.title}
                      </h3>
                      <p lang={article.locale} className="mt-2 text-pretty text-muted-foreground">
                        {article.description}
                      </p>
                      {article.readingMinutes !== undefined && (
                        <p className="mt-3 text-sm text-muted-foreground">
                          {t('help.readTime', { count: article.readingMinutes })}
                        </p>
                      )}
                    </div>
                    <span
                      className="shrink-0 text-primary-text motion-safe:transition-transform motion-safe:group-hover:translate-x-1 rtl:rotate-180"
                      aria-hidden
                    >
                      <RiArrowRightLine width={22} height={22} fill="currentColor" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p role="status">{t('help.noResults')}</p>
          )}
        </div>
      </section>

      <section
        aria-labelledby="help-more-title"
        className="help-photo-theme bg-background text-foreground"
      >
        <div className="container flex flex-wrap items-center justify-between gap-6 py-14 sm:py-20">
          <h2
            id="help-more-title"
            className="text-balance text-3xl font-medium tracking-tight sm:text-4xl"
          >
            {t('help.contactCta')}
          </h2>
          <div className="flex flex-col items-start gap-3">
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className={`inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 font-medium text-primary-foreground motion-safe:transition-opacity hover:opacity-90 ${focusClasses}`}
            >
              {t('help.contactCtaButton')}
              <RiArrowRightLine aria-hidden width={18} height={18} fill="currentColor" />
            </a>
            {/* The address is printed, not only linked: reachable by a person in
                any language and without a mail client (EU DSA, consumer law). */}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              dir="ltr"
              data-support-email
              className={`inline-flex min-h-11 items-center font-medium underline underline-offset-4 ${focusClasses}`}
            >
              {SUPPORT_EMAIL}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
