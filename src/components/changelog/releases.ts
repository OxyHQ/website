import type { StaticChangelogEntry as Release } from '../../content/changelog-loader';

export interface ReleaseDay {
  date: string;
  products: Map<string, Release[]>;
}

/** GitHub timestamps are UTC. Keep date groups stable across the build and the reader's time zone. */
export function releaseDay(entry: Release) {
  return new Date(entry.date).toISOString().slice(0, 10);
}

export function productKey(entry: Release) {
  return `${entry.repoOwner}/${entry.repoName}`;
}

// Group after filtering, never splitting a day or a product across pages.
export function groupReleases(entries: Release[], repo: string, month: string, query: string) {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const days = new Map<string, ReleaseDay>();
  let count = 0;
  for (const entry of entries) {
    const key = productKey(entry);
    if (repo && key !== repo) continue;
    const date = releaseDay(entry);
    if (month && !date.startsWith(month)) continue;
    if (terms.length) {
      const text = [entry.repoDisplayName, entry.title, entry.tagName, ...entry.tags, entry.content]
        .join(' ')
        .toLowerCase();
      if (!terms.every((term) => text.includes(term))) continue;
    }
    let group = days.get(date);
    if (!group) {
      group = { date, products: new Map() };
      days.set(date, group);
    }
    const notes = group.products.get(key) ?? [];
    notes.push(entry);
    group.products.set(key, notes);
    count++;
  }
  return { count, days: Array.from(days.values()) };
}

// A product can ship a dozen patches on the same day. Show the names of
// the affected packages once, keeping exact versions inside the disclosure.
export function releaseLabel(entries: Release[]) {
  if (entries.length === 1) return entries[0].title;
  const packages = entries.map(({ title }) => {
    const name = title.replace(/\s+v?\d+\.\d+\..*$/, '');
    if (!name.startsWith('@oxy.so/')) return name;
    return name
      .replace(/^@oxy\.so\/(?:bloom-)?/, '')
      .replaceAll('-', ' ')
      .replace(/^./, (letter) => letter.toUpperCase());
  });
  return Array.from(new Set(packages)).join(' · ');
}
