-- The pre-rebuild hero stored its paragraph as "intro"; the current JSONB shape calls it
-- "description". Keep the existing paragraph when no description has been written yet.
UPDATE "site_profile"
SET "hero" = ("hero" - 'intro') ||
  CASE
    WHEN coalesce("hero" ->> 'description', '') = ''
      AND coalesce("hero" ->> 'intro', '') <> ''
      THEN jsonb_build_object('description', "hero" ->> 'intro')
    ELSE '{}'::jsonb
  END
WHERE "hero" ? 'intro';
