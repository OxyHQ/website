-- Mention's web app answers on mention.org and Oxy stops operating
-- mention.earth. Repoint the links this site's own database still publishes.
-- Only values naming the old apex host change, so a CMS edit made since is kept
-- and a rerun changes nothing. Subdomains (agora., livekit.) are left alone:
-- they have no mention.org counterpart.
UPDATE "products"
SET "href" = regexp_replace("href", '^https?://mention\.earth', 'https://mention.org', 'i'),
    "updated_at" = now()
WHERE "product_id" = 'mention'
  AND "href" ~* '^https?://mention\.earth(/|$)';
--> statement-breakpoint
UPDATE "newsroom_posts"
SET "content" = replace("content", '[mention.earth](https://mention.earth)', '[mention.org](https://mention.org)'),
    "updated_at" = now()
WHERE "slug" IN ('mention-joins-the-fediverse', 'introducing-rooms-live-audio-on-mention')
  AND strpos("content", '[mention.earth](https://mention.earth)') > 0;
