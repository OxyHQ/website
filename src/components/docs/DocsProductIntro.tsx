import { docsProductIntro } from '../../content/docs-intro';
import { Link } from '../../lib/navigation';

/** The opening sentence of a product's documentation index; see `docs-intro`. */
export function DocsProductIntro({ shortName }: { shortName: string }) {
  const parts = docsProductIntro(shortName);
  if (!parts) return null;
  return (
    <p className="not-prose mb-6 text-base text-muted-foreground">
      {parts.map((part) => {
        if (typeof part === 'string') return part;
        const className = 'font-medium text-primary-text underline underline-offset-4';
        return part.href.startsWith('/') ? (
          <Link key={part.href} to={part.href} className={className}>
            {part.label}
          </Link>
        ) : (
          <a key={part.href} href={part.href} className={className}>
            {part.label}
          </a>
        );
      })}
    </p>
  );
}
