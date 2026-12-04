-- Live audio runs on livekit.oxy.so, and livekit.mention.earth no longer
-- resolves, so the Rooms announcement links to a dead host. Only that link
-- changes: an edit made elsewhere in the post is kept, and a rerun finds
-- nothing to change.
UPDATE "newsroom_posts"
SET "content" = replace("content", '[livekit.mention.earth](https://livekit.mention.earth)', '[livekit.oxy.so](https://livekit.oxy.so)'),
    "updated_at" = now()
WHERE "slug" = 'introducing-rooms-live-audio-on-mention'
  AND strpos("content", '[livekit.mention.earth](https://livekit.mention.earth)') > 0;
