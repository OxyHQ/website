-- The February 2026 Mention update post says "All of this is open source". The
-- code is public on GitHub under the Breathe License 1.0, so the sentence says
-- that. Only that passage changes: an edit made elsewhere in the post is kept,
-- and a rerun finds nothing to change.
UPDATE "newsroom_posts"
SET "content" = replace("content", 'All of this is open source', 'All of this code is public on GitHub under the Breathe License 1.0'),
    "updated_at" = now()
WHERE "slug" = 'mention-updates-search-muting-trending-february-2026'
  AND strpos("content", 'All of this is open source') > 0;
