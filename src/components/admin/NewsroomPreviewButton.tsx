import { Button } from '@oxy.so/bloom/button';
import { newsroomPreviewPath } from '../../lib/newsroomPreview';

/**
 * Opens the admin-only preview of a saved Newsroom post in a new tab.
 *
 * A link, not a fetch: the tab loads the SPA and asks the API for the post with
 * its own session, so nothing about the draft travels in the URL but its slug.
 * `noreferrer` keeps the admin's address from reaching the page it opens.
 */
export default function NewsroomPreviewButton({
  slug,
  appearance = 'subtle',
}: {
  slug: string;
  appearance?: 'subtle' | 'outline';
}) {
  return (
    <Button asChild appearance={appearance} tone="neutral">
      <a href={newsroomPreviewPath(slug)} target="_blank" rel="noopener noreferrer">
        Preview
      </a>
    </Button>
  );
}
