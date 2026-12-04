-- Live audio is now Syra, and Mention's mobile apps are not in the App Store or
-- Google Play yet. The Rooms announcement still named the old standalone app
-- and its host, and said Rooms shipped on iOS and Android.
--
-- Each passage is replaced on its own, so an edit made elsewhere in the post
-- since is kept, and a rerun finds nothing to change. The slug stays. No
-- translation row exists for this post: every locale serves these columns.
DO $$
DECLARE
  passage text[];
  passages constant text[] := ARRAY[
    ['it also has its own standalone app: Agora at agora.mention.earth.',
     'live audio also has its own standalone app: Syra at syra.fm.'],
    ['and it also has its own standalone app — **Agora**, available at [agora.mention.earth](https://agora.mention.earth).',
     'and live audio also has its own home — **Syra**, at [syra.fm](https://syra.fm).'],
    ['all inside Mention, or through the dedicated Agora app.',
     'all inside Mention, or in Syra.'],
    ['hosted by a Mention or Agora user.',
     'hosted by a Mention or Syra user.'],
    ['## Cross-Platform from Day One',
     '## Built to Be Cross-Platform'],
    ['Rooms works on **web, iOS, and Android** from launch — whether you use it inside Mention or through the standalone Agora app.',
     'Rooms works on the **web**, and Mention''s mobile apps are coming soon.'],
    ['- **iOS and Android** — Uses',
     '- **iOS and Android** (coming soon) — Uses'],
    ['## Agora: Rooms With Its Own Front Door',
     '## Syra: Live Audio With Its Own Front Door'],
    ['Rooms is built into Mention and also exists as **Agora** — a dedicated app at [agora.mention.earth](https://agora.mention.earth). Same infrastructure, same rooms, same community. Whether you open Rooms inside Mention or launch Agora directly, you are in the same ecosystem. Agora simply gives Rooms a focused experience built entirely around live audio, for users who want to jump straight in.',
     'Rooms is built into Mention, and live audio also has a home of its own: **[Syra](https://oxy.so/apps/syra/)**, at [syra.fm](https://syra.fm).'],
    ['and as the standalone **Agora** app at [agora.mention.earth](https://agora.mention.earth).',
     'on the web. Live audio also has its own home in **Syra**, at [syra.fm](https://syra.fm).']
  ];
BEGIN
  FOREACH passage SLICE 1 IN ARRAY passages LOOP
    UPDATE "newsroom_posts"
    SET "resume" = replace("resume", passage[1], passage[2]),
        "description" = replace("description", passage[1], passage[2]),
        "content" = replace("content", passage[1], passage[2]),
        "updated_at" = now()
    WHERE "slug" = 'introducing-rooms-live-audio-on-mention'
      AND (
        strpos("resume", passage[1]) > 0
        OR strpos("description", passage[1]) > 0
        OR strpos("content", passage[1]) > 0
      );
  END LOOP;
END $$;
--> statement-breakpoint
-- The post is dated February 2026, so say that its copy changed. The retired
-- tag is what marks a row as not yet updated, so a rerun adds no second note.
UPDATE "newsroom_posts"
SET "content" = E'*Updated December 2026: live audio is now Syra, and Mention\'s mobile apps are not in the App Store or Google Play yet.*\n\n' || "content",
    "tags" = array_replace("tags", 'agora', 'syra'),
    "updated_at" = now()
WHERE "slug" = 'introducing-rooms-live-audio-on-mention'
  AND 'agora' = ANY("tags");
