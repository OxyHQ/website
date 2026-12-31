import { Fragment } from 'react';
import { parseInlineMarkup } from '../../lib/inlineMarkup';
import { Link } from '../../lib/navigation';

/** Renders `**bold**` and `[label](linkKey)` from a translated string. See `parseInlineMarkup`. */
export default function InlineMarkup({
  text,
  links,
  linkClassName = 'text-primary-text underline underline-offset-4 hover:text-foreground',
}: {
  text: string;
  /** Where each link key goes. */
  links: Readonly<Record<string, string>>;
  linkClassName?: string;
}) {
  return parseInlineMarkup(text).map((segment, index) => {
    const key = `${index}:${segment.text}`;
    if (segment.kind === 'strong') return <strong key={key}>{segment.text}</strong>;
    if (segment.kind === 'link') {
      const href = links[segment.key];
      return href ? (
        <Link key={key} className={linkClassName} to={href}>
          {segment.text}
        </Link>
      ) : (
        <Fragment key={key}>{segment.text}</Fragment>
      );
    }
    return <Fragment key={key}>{segment.text}</Fragment>;
  });
}
