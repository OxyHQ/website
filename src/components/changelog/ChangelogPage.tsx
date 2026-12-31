import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Button } from '@oxy.so/bloom/button';
import { Search } from '@oxy.so/bloom/search';
import { RiArrowDownSLine } from '@oxy.so/bloom/icons/RiArrowDownSLine';
import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { getStaticChangelog, type StaticChangelogEntry } from '../../content/changelog-loader';
import { getBrandMark } from '../../data/brand-assets';
import { useTranslation } from '../../lib/i18n';
import { AnimatedTitle } from '../ui/AnimatedTitle';
import OptionSelect from '../ui/OptionSelect';
import Logo from '../ui/Logo';
import { groupReleases, productKey, releaseDay, releaseLabel } from './releases';
import './changelog.css';
import { markBrand } from '../../lib/trademark';

const DAY_BATCH = 5;

/**
 * A release body is written for GitHub, so its relative links point inside the
 * repository that published it. Rendered here they resolved against oxy.so and
 * 404'd, so they are re-pointed at the repo on its default branch: `tree` for a
 * directory, `blob` for a file, which is how GitHub itself resolves them.
 */
function resolveReleaseLink(
  href: string | undefined,
  entry: StaticChangelogEntry,
): string | undefined {
  if (!href || /^([a-z]+:|#|\/\/)/i.test(href)) return href;
  if (!entry.repoOwner || !entry.repoName) return href;
  const path = href.replace(/^\.?\//, '');
  const kind = path.endsWith('/') ? 'tree' : 'blob';
  return `https://github.com/${entry.repoOwner}/${entry.repoName}/${kind}/HEAD/${path}`;
}

/**
 * A release body written on GitHub usually opens with its own title, because
 * there the title is not otherwise on the page. Here it sits directly above the
 * body, so the same words landed twice — and matching the two strings does not
 * catch it, since the release title carries a version the heading leaves out.
 *
 * So the rule is structural: a body's leading LEVEL-ONE heading is the release
 * announcing itself and comes off. Every heading below that is a real section
 * of the note and stays.
 */
function withoutLeadingTitle(content: string): string {
  const lines = content.split('\n');
  const first = lines.findIndex((line) => line.trim() !== '');
  if (first === -1 || !/^#\s+/.test(lines[first])) return content;
  return lines
    .slice(first + 1)
    .join('\n')
    .replace(/^\s+/, '');
}

function ReleaseBody({ entry, expanded }: { entry: StaticChangelogEntry; expanded: boolean }) {
  return (
    <>
      {/* Parse a long GitHub document only once the reader opens it. Even
          without scripting, each summary keeps a direct link to the source. */}
      {expanded && (
        <div
          className="release-body prose prose-sm max-w-none leading-prose text-muted-foreground prose-headings:text-foreground prose-a:text-primary-text prose-strong:text-foreground prose-code:text-foreground"
          lang="en"
          dir="auto"
        >
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              a: ({ href, children }) => (
                <a href={resolveReleaseLink(href, entry)} target="_blank" rel="noopener noreferrer">
                  {children}
                </a>
              ),
              h1: ({ children }) => <h4>{children}</h4>,
              h2: ({ children }) => <h4>{children}</h4>,
              h3: ({ children }) => <h4>{children}</h4>,
              img: ({ alt }) => <>{alt}</>,
            }}
          >
            {withoutLeadingTitle(entry.content)}
          </ReactMarkdown>
        </div>
      )}
      {entry.htmlUrl && (
        <a
          href={entry.htmlUrl}
          className="mb-4 mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary-text underline underline-offset-4"
        >
          GitHub <RiArrowRightUpLine size={16} />
        </a>
      )}
    </>
  );
}

function ReleaseNote({ entry, target }: { entry: StaticChangelogEntry; target: string }) {
  const [expanded, setExpanded] = useState(target === entry._id);
  return (
    <details
      id={entry._id}
      className="release-note"
      open={expanded}
      onToggle={(event) => setExpanded(event.currentTarget.open)}
    >
      <summary className="flex min-h-12 items-center justify-between gap-4 py-3 font-medium">
        <bdi>{entry.title}</bdi>
        <span className="release-chevron">
          <RiArrowDownSLine size={18} />
        </span>
      </summary>
      <ReleaseBody entry={entry} expanded={expanded} />
    </details>
  );
}

function ProductReleases({ notes, target }: { notes: StaticChangelogEntry[]; target: string }) {
  const { t, locale } = useTranslation();
  const latest = notes[0];
  const single = notes.length === 1;
  const mark = getBrandMark(latest.repoName.toLowerCase());
  const [expanded, setExpanded] = useState(notes.some((note) => note._id === target));
  return (
    <details
      id={single ? latest._id : undefined}
      className="release-product"
      open={expanded}
      onToggle={(event) => setExpanded(event.currentTarget.open)}
    >
      <summary className="flex items-center gap-3 py-5 sm:gap-5">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center sm:size-11">
          {mark ? (
            <img src={mark} width={40} height={40} alt="" className="rounded-xl object-contain" />
          ) : (
            <Logo className="w-10" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xl font-medium tracking-tight sm:text-2xl">
            {latest.repoDisplayName || latest.repoName}
          </span>
          <bdi className="mt-1 block text-sm leading-body text-muted-foreground">
            {releaseLabel(notes)}
          </bdi>
        </span>
        {!single && (
          <span className="text-sm tabular-nums text-muted-foreground">
            <span className="sr-only">{t('bloom.table.results')} </span>
            {notes.length.toLocaleString(locale)}
          </span>
        )}
        <span className="release-chevron">
          <RiArrowDownSLine size={22} />
        </span>
      </summary>
      <div className="release-notes">
        {single ? (
          <ReleaseBody entry={latest} expanded={expanded} />
        ) : (
          notes.map((entry) => <ReleaseNote key={entry._id} entry={entry} target={target} />)
        )}
      </div>
    </details>
  );
}

const archive = getStaticChangelog();
const availableProducts = new Set(archive.entries.map(productKey));
const monthKeys = [...new Set(archive.entries.map((entry) => releaseDay(entry).slice(0, 7)))];

export default function ChangelogContent() {
  const { t, locale } = useTranslation();
  const title = t('changelog.heading');
  const allProducts = t('bloom.table.products');
  const anyMonth = t('bloom.month');
  const [repo, setRepo] = useState('');
  const [month, setMonth] = useState('');
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState('');
  const [limit, setLimit] = useState(DAY_BATCH);
  const { days, count } = groupReleases(archive.entries, repo, month, query);
  const monthLabel = new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const dayLabel = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' });

  // Existing release URLs use #gh-<id>. Reveal the appropriate day and
  // product before scrolling, even when the entry is outside the first batch.
  useEffect(() => {
    let frame = 0;
    function followRelease() {
      const id = window.location.hash.slice(1);
      const entry = archive.entries.find((release) => release._id === id);
      if (!entry) return;
      setMonth(releaseDay(entry).slice(0, 7));
      setRepo(productKey(entry));
      setQuery('');
      setLimit(Number.POSITIVE_INFINITY);
      setTarget(id);
      frame = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
    }
    followRelease();
    window.addEventListener('hashchange', followRelease);
    return () => {
      window.removeEventListener('hashchange', followRelease);
      cancelAnimationFrame(frame);
    };
  }, []);

  function resetBatch() {
    setLimit(DAY_BATCH);
    setTarget('');
  }
  function search(value: string) {
    setQuery(value);
    resetBatch();
  }
  function showMore() {
    const nextDay = days[limit].date;
    setLimit(limit + DAY_BATCH);
    requestAnimationFrame(() => {
      const heading = document.getElementById(`day-${nextDay}`);
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: 'nearest' });
    });
  }

  return (
    <article className="release-archive text-foreground">
      <header className="container grid items-end gap-6 py-14 md:py-20 lg:grid-cols-[1.35fr_1fr] lg:gap-16">
        <AnimatedTitle
          as="h1"
          static={title.split(' ').some((word) => word.length > 12)}
          className="min-w-0 font-display text-page tracking-[-0.045em] [overflow-wrap:anywhere] hyphens-auto"
        >
          {title}
        </AnimatedTitle>
        <p className="max-w-lg text-balance text-lg leading-relaxed text-muted-foreground lg:text-xl">
          {markBrand('Oxy', t('changelog.subheading'))[0]}
        </p>
      </header>
      <div className="bg-card py-10 sm:py-16">
        <div className="container">
          {/* The select shows a raw value before hydration. Use the readable
              labels for the two defaults so the initial frame matches. */}
          <div className="release-filters">
            <OptionSelect
              label={t('navbar.products')}
              value={repo || allProducts}
              onValueChange={(value) => {
                setRepo(value === allProducts ? '' : value);
                resetBatch();
              }}
              options={[
                { value: allProducts, label: allProducts },
                ...archive.repos
                  .filter((item) => availableProducts.has(`${item.owner}/${item.name}`))
                  .map((item) => ({
                    value: `${item.owner}/${item.name}`,
                    label: item.displayName,
                  })),
              ]}
            />
            <OptionSelect
              label={anyMonth}
              value={month || anyMonth}
              onValueChange={(value) => {
                setMonth(value === anyMonth ? '' : value);
                resetBatch();
              }}
              options={[
                { value: anyMonth, label: anyMonth },
                ...monthKeys.map((key) => ({
                  value: key,
                  label: monthLabel.format(new Date(`${key}-01`)),
                })),
              ]}
            />
            <div className="release-search">
              <Search
                label={t('common.search')}
                accessibilityLabel={t('common.search')}
                placeholder={t('common.search')}
                value={query}
                onChangeText={search}
                onClearText={() => search('')}
              />
            </div>
          </div>
          <p className="mt-4 text-sm text-muted-foreground" role="status">
            {count
              ? `${t('bloom.table.results')} · ${count.toLocaleString(locale)}`
              : t('changelog.noResults')}
          </p>
          {days.slice(0, limit).map(({ date, products }) => (
            <section key={date} className="release-day" aria-labelledby={`day-${date}`}>
              <h2 id={`day-${date}`} tabIndex={-1} className="release-date">
                <time dateTime={date}>{dayLabel.format(new Date(date))}</time>
              </h2>
              <div className="min-w-0">
                {Array.from(products, ([key, notes]) => (
                  <ProductReleases key={`${key}-${target}`} notes={notes} target={target} />
                ))}
              </div>
            </section>
          ))}
          {days.length > limit && (
            <div className="mt-12 flex justify-center">
              <Button appearance="outline" tone="neutral" size="lg" onPress={showMore}>
                {t('common.viewMore')}
              </Button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
