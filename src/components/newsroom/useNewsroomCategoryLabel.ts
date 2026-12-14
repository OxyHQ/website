import { useCallback } from 'react';
import { useTranslation } from '../../lib/i18n';

/**
 * Display name for a post category in the active language.
 *
 * Categories are stored, filtered on and put in URLs by their English name
 * (`?category=Company`); only what a reader sees is translated. A category the
 * dictionary has no entry for (the CMS accepts any string) shows as written.
 */
export function useNewsroomCategoryLabel(): (category: string) => string {
  const { t } = useTranslation();
  return useCallback(
    (category: string) => {
      const key = `newsroom.categories.${category}`;
      const label = t(key);
      return label === key ? category : label;
    },
    [t],
  );
}
