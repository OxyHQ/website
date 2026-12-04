/** `/faircoin-today/` is named after the heading of the one section it holds. */
export const FAIRCOIN_TODAY_PATH = '/faircoin-today';

/** The heading is a sentence; a document title and a link label drop its full stop. */
export function faircoinTodayTitle(heading: string): string {
  return heading.replace(/[.。]\s*$/, '');
}
