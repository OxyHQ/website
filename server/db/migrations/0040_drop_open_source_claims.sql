-- Two published texts still call Oxy's code "open source", which the public
-- copy no longer does: the code is public on GitHub under a licence that is
-- named (the Breathe License 1.0 for Oxy's own apps), and "open source" is a
-- claim the licence does not make. Both texts feed the support assistant's
-- knowledge feed (`/api/support/knowledge`) and one is the /newsroom page's
-- description, so the assistant repeated the claim in every language.
--
-- Only the phrase changes: an edit made in the CMS since is kept, a translation
-- row that carries the same phrase is corrected the same way, and a rerun finds
-- nothing to change. Nothing is added that the row did not already say.

-- 1. The /newsroom page's description called Oxy "an open-source ecosystem".
UPDATE "pages"
SET "description" = replace("description", 'an open-source ecosystem of apps and tools', 'an ecosystem of apps and tools'),
    "updated_at" = now()
WHERE "slug" = 'newsroom'
  AND strpos("description", 'an open-source ecosystem of apps and tools') > 0;
--> statement-breakpoint
UPDATE "translations"
SET "fields" = replace("fields"::text, 'an open-source ecosystem of apps and tools', 'an ecosystem of apps and tools')::jsonb
WHERE "collection_name" = 'pages'
  AND "document_id" IN (SELECT "_id" FROM "pages" WHERE "slug" = 'newsroom')
  AND strpos("fields"::text, 'an open-source ecosystem of apps and tools') > 0;
--> statement-breakpoint
-- 2. The post introducing Alia and Codea said the Codea VS Code extension
--    was "open source under the MIT license". The extension is retired; its
--    repository was and is public on GitHub under the MIT license, and that is
--    all the sentence now says.
UPDATE "newsroom_posts"
SET "content" = replace("content", 'It''s open source under the MIT license, and you can find it on', 'Its code is public under the MIT license, and you can find it on'),
    "updated_at" = now()
WHERE "slug" = 'introducing-alia-oxy-ai-assistant'
  AND strpos("content", 'It''s open source under the MIT license, and you can find it on') > 0;
--> statement-breakpoint
UPDATE "translations"
SET "fields" = replace("fields"::text, 'It''s open source under the MIT license, and you can find it on', 'Its code is public under the MIT license, and you can find it on')::jsonb
WHERE "collection_name" = 'newsroom'
  AND "document_id" IN (SELECT "_id" FROM "newsroom_posts" WHERE "slug" = 'introducing-alia-oxy-ai-assistant')
  AND strpos("fields"::text, 'It''s open source under the MIT license, and you can find it on') > 0;
