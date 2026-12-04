import type { NewsroomExternalEntry } from '../../data/newsroom';
import { NEWS_CARD_LINK_CLASS } from './NewsCardTile';

/*
 * A newsroom item that is read on another publication's site: the outlet's logo
 * and name, the headline, one quoted sentence and, where set, the entry's note.
 * Shared by the mounted list and the prerendered one, like `NewsCardTile`.
 */

/** Outlet marks are drawn for light backgrounds, so the chip is light in both modes. */
function OutletLogo({ entry }: { entry: NewsroomExternalEntry }) {
  return (
    <span className="flex rounded-lg bg-card p-3 dark:bg-foreground">
      <img
        src={entry.logo}
        alt={entry.outlet}
        width={64}
        height={64}
        decoding="async"
        className="size-16 object-contain"
      />
    </span>
  );
}

function EntryText({ entry }: { entry: NewsroomExternalEntry }) {
  return (
    <>
      <q className="text-body-md text-muted-foreground">{entry.quote}</q>
      <span className="text-body-sm text-foreground">{entry.outlet}</span>
      {entry.note && <span className="text-xs text-muted-foreground">{entry.note}</span>}
    </>
  );
}

function externalLinkProps(entry: NewsroomExternalEntry) {
  return { href: entry.url, target: '_blank', rel: 'noopener noreferrer', lang: entry.lang };
}

export function ExternalNewsCard({
  entry,
  featured = false,
}: {
  entry: NewsroomExternalEntry;
  featured?: boolean;
}) {
  const Heading = featured ? 'h2' : 'h3';
  return (
    <a {...externalLinkProps(entry)} className={NEWS_CARD_LINK_CLASS}>
      <div
        className={`flex w-full items-center justify-center rounded-md bg-surface ${
          featured ? 'aspect-[4/5] @lg:aspect-video' : 'aspect-square'
        }`}
      >
        <OutletLogo entry={entry} />
      </div>
      <div className={`flex flex-col gap-1.5 ${featured ? 'mt-5 max-w-4xl @lg:pe-10' : 'mt-3'}`}>
        <Heading
          className={`text-foreground transition-colors group-hover:text-muted-foreground ${
            featured ? 'text-display-6' : 'text-heading-xl'
          }`}
        >
          {entry.headline}
        </Heading>
        <EntryText entry={entry} />
      </div>
    </a>
  );
}

export function ExternalNewsListRow({ entry }: { entry: NewsroomExternalEntry }) {
  return (
    <article className="group border-b border-border py-8 transition-colors hover:border-muted-foreground">
      <a
        {...externalLinkProps(entry)}
        className="flex w-full flex-col gap-6 rounded-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary md:flex-row md:gap-0"
      >
        <span className="flex items-start md:flex-[0_0_17.813rem]">
          <OutletLogo entry={entry} />
        </span>
        <span className="flex w-full max-w-[40.4375rem] flex-col gap-3 md:ps-8">
          <h2 className="text-heading-xl transition-colors group-hover:text-muted-foreground">
            {entry.headline}
          </h2>
          <EntryText entry={entry} />
        </span>
      </a>
    </article>
  );
}
