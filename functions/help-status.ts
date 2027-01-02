/**
 * `/help/<slug>/` and `/<locale>/help/<slug>/`, for a CMS article: one path
 * segment of lowercase words (`HELP_ARTICLE_SLUG`). The articles kept in the
 * repository have two segments and are prerendered files, so they never reach
 * the lookup this feeds.
 */
const HELP_ARTICLE_PATH = /^\/(?:([a-z]{2})\/)?help\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/;

export interface HelpPathMatch {
  locale?: string;
  slug: string;
}

export function matchHelpArticlePath(pathname: string): HelpPathMatch | null {
  const match = HELP_ARTICLE_PATH.exec(pathname);
  if (!match?.[2]) return null;
  return { locale: match[1], slug: match[2] };
}

/** Marker emitted only for a build-time-known CMS help article. */
export function hasPrerenderedHelpArticle(html: string): boolean {
  return html.includes('data-prerender-kind="help-article"');
}
