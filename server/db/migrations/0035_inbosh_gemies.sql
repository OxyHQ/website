-- The mail product's name is Inbosh, and Gemies joins the catalogue.
--
-- The `inbox` product id stays, so /apps/inbox/ keeps its address. Each column
-- changes only while it still holds the old copy: a row an editor has reworded
-- since is theirs, and a rerun changes nothing.
UPDATE "products"
SET "name" = 'Inbosh by Oxy', "updated_at" = now()
WHERE "product_id" = 'inbox' AND "name" IN ('Inbox by Oxy', 'Oxy Inbox');
--> statement-breakpoint
UPDATE "products"
SET "description" = 'Inbosh by Oxy is an email app: read, organise and reply with your Oxy account.',
    "updated_at" = now()
WHERE "product_id" = 'inbox'
  AND "description" IN ('Email app from Oxy', 'Unified messaging across Oxy.');
--> statement-breakpoint
UPDATE "products"
SET "cta" = 'Explore Inbosh', "updated_at" = now()
WHERE "product_id" = 'inbox' AND "cta" = 'Explore Inbox';
--> statement-breakpoint
-- Two landing pages the catalogue names do not exist: Mercaria's is at
-- /mercaria, and Clarity has none, so its page opens clarity.surf.
UPDATE "products"
SET "landing_url" = '/mercaria', "updated_at" = now()
WHERE "product_id" = 'mercaria' AND "landing_url" = '/marketplace';
--> statement-breakpoint
UPDATE "products"
SET "landing_url" = NULL, "updated_at" = now()
WHERE "product_id" = 'clarity' AND "landing_url" = '/clarity';
--> statement-breakpoint
-- Not on the status page: Gemies has no health endpoint registered here.
INSERT INTO "products" (
  "_id", "product_id", "name", "tagline", "description", "href", "health_url",
  "external", "cta", "brand", "mark", "category", "section", "lifecycle",
  "show_on_products", "show_on_status", "show_in_nav", "order"
)
VALUES (
  '7ab1c40e9d2f4b6a8c31e5d0', 'gemies', 'Gemies', 'AI teammates you shape',
  'Gemies are AI teammates you shape, and Alia is one of them. Each Gemie has its own Oxy account and memory.',
  'https://gemies.ai/', NULL, true, 'Open Gemies', '#1dfc00', 'G',
  (SELECT "_id" FROM "categories" WHERE "slug" = 'apps'), 'apps', 'live',
  true, false, true, 5
)
ON CONFLICT ("product_id") DO NOTHING;
