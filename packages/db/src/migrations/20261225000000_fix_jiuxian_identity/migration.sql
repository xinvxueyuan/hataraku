-- The first multi-author migration replaced both old brand names in the hero title, which can
-- produce the same new name twice. Normalize only that known duplicate.
UPDATE "site_profile"
SET "hero" = jsonb_set("hero", '{title}', to_jsonb('玖弦小站'::text))
WHERE "id" = 1
  AND "hero" ->> 'title' = '玖弦小站 玖弦小站';
--> statement-breakpoint
-- Replace the old site description with the GitHub account description when it is still the
-- legacy default, so a later author edit is not overwritten.
UPDATE "site_profile"
SET "description" = '可那些没有天赋的人呢  譬如我'
WHERE "id" = 1
  AND "description" = '把代码、学习与生活编排成一片可阅读的个人星图';
