-- The Alia assistant and the Codea coding assistant (VS Code extension and CLI)
-- are retired; Gemies is the assistant. This takes them off every public
-- listing the website's database feeds. It keeps every row: a newsroom post
-- tagged with a product holds that product's `_id`, and old posts are history.
-- The pages' old addresses answer one 301 to https://gemies.ai/ at the edge
-- (`functions/_middleware.ts`).
--
-- Each statement changes only what still names a retired product, so an edit an
-- editor made since survives, and a rerun changes nothing.

-- 1. Off /apps, the navigation and the status page. Alia's readiness URL,
--    api.gemies.ai, is the Gemies backend's, so it moves to the Gemies row and
--    the service stays on the status page under its new name. Only a Gemies row
--    nobody has touched (no health URL, off the board) is changed.
UPDATE "products"
SET "show_on_products" = false, "show_on_status" = false, "show_in_nav" = false,
    "updated_at" = now()
WHERE "product_id" IN ('alia', 'codea', 'codex-extension')
  AND ("show_on_products" OR "show_on_status" OR "show_in_nav");
--> statement-breakpoint
UPDATE "products"
SET "health_url" = 'https://api.gemies.ai/health/ready', "show_on_status" = true,
    "updated_at" = now()
WHERE "product_id" = 'gemies' AND "health_url" IS NULL AND NOT "show_on_status";
--> statement-breakpoint
-- The Gemies row's copy named Alia as one of them. Only the copy 0035 wrote is
-- replaced; an editor's own wording stays.
UPDATE "products"
SET "description" = 'Gemies are AI teammates you shape. Each Gemie has its own Oxy account and memory.',
    "updated_at" = now()
WHERE "product_id" = 'gemies'
  AND "description" = 'Gemies are AI teammates you shape, and Alia is one of them. Each Gemie has its own Oxy account and memory.';
--> statement-breakpoint
-- Kaana's copy said it serves inference "to Alia". Same rule: only the text the
-- seed wrote.
UPDATE "products"
SET "description" = replace("description", 'serves AI model inference to Alia and every other Oxy app', 'serves AI model inference to Gemies and every other Oxy app'),
    "updated_at" = now()
WHERE "product_id" = 'kaana'
  AND "description" LIKE '%serves AI model inference to Alia and every other Oxy app%';
--> statement-breakpoint
-- The Oxy AI row was made from Alia's: its app address is alia.onl and its icon,
-- colour and mark are Alia's. Point it at its own page and drop the icon link
-- (the media row stays; the page falls back to the Oxy AI mark). Each column
-- only while it still holds Alia's value.
UPDATE "products"
SET "href" = '/ai', "updated_at" = now()
WHERE "product_id" = 'oxy-ai' AND "href" ~* '^https?://(www\.)?alia\.onl/?$';
--> statement-breakpoint
UPDATE "products" AS p
SET "logo" = NULL, "updated_at" = now()
FROM "media" AS m
WHERE p."product_id" = 'oxy-ai' AND p."logo" = m."_id" AND m."filename" = 'alia.png';
--> statement-breakpoint
UPDATE "products"
SET "brand" = '#dc2626', "mark" = 'O', "updated_at" = now()
WHERE "product_id" = 'oxy-ai' AND "brand" = '#fab8ff' AND "mark" = 'A';
--> statement-breakpoint
-- 2. The footer's stored columns and the stored navigation dropdowns: drop the
--    links that point at a retired page. Columns and dropdowns are kept even
--    when they end up empty; an editor decides whether to delete them.
UPDATE "footers"
SET "columns" = (
  SELECT COALESCE(jsonb_agg(
    CASE WHEN jsonb_typeof(col -> 'links') = 'array'
      THEN jsonb_set(col, '{links}', COALESCE((
        SELECT jsonb_agg(link ORDER BY link_position)
        FROM jsonb_array_elements(col -> 'links') WITH ORDINALITY AS l(link, link_position)
        WHERE COALESCE(link ->> 'href', '') !~* '^(https?://(www\.)?alia\.onl|/alia|/codea|/apps/(alia|codea|codex-extension)|/developers/docs/alia)([/?#]|$)'
          AND COALESCE(link ->> 'href', '') !~* '^/ai#alia-models$'
      ), '[]'::jsonb))
      ELSE col
    END ORDER BY col_position), '[]'::jsonb)
  FROM jsonb_array_elements("columns") WITH ORDINALITY AS c(col, col_position)
), "updated_at" = now()
WHERE "columns"::text ~* '(alia\.onl|"/(alia|codea)["/?#]|/apps/(alia|codea|codex-extension)["/?#]|/developers/docs/alia["/?#]|/ai#alia-models")';
--> statement-breakpoint
UPDATE "navigation_dropdowns"
SET "items" = (
  SELECT COALESCE(jsonb_agg(item ORDER BY item_position), '[]'::jsonb)
  FROM jsonb_array_elements("items") WITH ORDINALITY AS i(item, item_position)
  WHERE COALESCE(item ->> 'href', '') !~* '^(https?://(www\.)?alia\.onl|/alia|/codea|/apps/(alia|codea|codex-extension)|/developers/docs/alia)([/?#]|$)'
    AND COALESCE(item ->> 'href', '') !~* '^/ai#alia-models$'
), "updated_at" = now()
WHERE "kind" = 'manual'
  AND "items"::text ~* '(alia\.onl|"/(alia|codea)["/?#]|/apps/(alia|codea|codex-extension)["/?#]|/developers/docs/alia["/?#]|/ai#alia-models")';
--> statement-breakpoint
-- 3. Search metadata and the CMS page of the retired pages. Nothing is served
--    at these paths any more.
DELETE FROM "seo_entries"
WHERE "path" ~* '^/(alia|codea|apps/(alia|codea|codex-extension)|developers/docs/alia)(/|$)';
--> statement-breakpoint
DELETE FROM "pages" WHERE "slug" = 'codea';
--> statement-breakpoint
-- The Acceptable Use Policy lists the products it covers. Only that list entry
-- changes; nothing else in the document does (the LLMs notice, which describes
-- how the agent runtime works, is not touched). The privacy documents come from
-- the repository and sync on deploy.
UPDATE "pages"
SET "sections" = replace("sections"::text, 'Oxy Mail, Alia and Console', 'Oxy Mail, Gemies and Console')::jsonb,
    "updated_at" = now()
WHERE "slug" = 'legal-aup' AND "sections"::text LIKE '%Oxy Mail, Alia and Console%';
--> statement-breakpoint
-- 4. The feature board and its proposals: the Alia repository is archived, so
--    an issue opened there would be rejected. Changelog sync is left as it is.
UPDATE "tracked_repos"
SET "feature_board" = false, "accepts_proposals" = false, "updated_at" = now()
WHERE "owner" = 'OxyHQ' AND lower("repo") IN ('alia', 'codea')
  AND ("feature_board" OR "accepts_proposals");
