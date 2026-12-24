CREATE TABLE "author_invitations" (
	"email" text PRIMARY KEY,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "author_profiles" (
	"bio" text,
	"display_name" text NOT NULL,
	"links" text[] DEFAULT '{}'::text[] NOT NULL,
	"slug" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"user_id" text PRIMARY KEY,
	CONSTRAINT "author_profiles_status_check" CHECK ("status" in ('active', 'inactive'))
);
--> statement-breakpoint
CREATE TABLE "post_authors" (
	"position" integer NOT NULL,
	"post_id" integer,
	"role" text NOT NULL,
	"user_id" text,
	CONSTRAINT "post_authors_pkey" PRIMARY KEY("post_id","user_id"),
	CONSTRAINT "post_authors_role_check" CHECK (("position" = 0 and "role" = 'primary') or ("position" > 0 and "role" = 'coauthor'))
);
--> statement-breakpoint
CREATE TABLE "user_roles" (
	"role" text DEFAULT 'reader' NOT NULL,
	"user_id" text PRIMARY KEY,
	CONSTRAINT "user_roles_role_check" CHECK ("role" in ('reader', 'author', 'editor', 'admin'))
);
--> statement-breakpoint
ALTER TABLE "api_tokens" ADD COLUMN "user_id" text;--> statement-breakpoint
ALTER TABLE "changelog_entries" ADD COLUMN "author_id" text;--> statement-breakpoint
ALTER TABLE "micro_posts" ADD COLUMN "author_id" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "author_id" text;--> statement-breakpoint
ALTER TABLE "albums" ADD COLUMN "author_id" text;--> statement-breakpoint
ALTER TABLE "diary_entries" ADD COLUMN "author_id" text;--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "author_id" text;--> statement-breakpoint
CREATE UNIQUE INDEX "author_profiles_slug_key" ON "author_profiles" ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "post_authors_position_key" ON "post_authors" ("post_id","position");--> statement-breakpoint
ALTER TABLE "api_tokens" ADD CONSTRAINT "api_tokens_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "author_profiles" ADD CONSTRAINT "author_profiles_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "post_authors" ADD CONSTRAINT "post_authors_post_id_posts_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "post_authors" ADD CONSTRAINT "post_authors_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "changelog_entries" ADD CONSTRAINT "changelog_entries_author_id_user_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "micro_posts" ADD CONSTRAINT "micro_posts_author_id_user_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_author_id_user_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "albums" ADD CONSTRAINT "albums_author_id_user_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "diary_entries" ADD CONSTRAINT "diary_entries_author_id_user_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_author_id_user_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user"("id") ON DELETE RESTRICT;
--> statement-breakpoint
DO $bootstrap$
DECLARE
  owner_id text;
  matches integer;
BEGIN
  SELECT count(*), min(id) INTO matches, owner_id FROM "user";
  IF matches > 1 THEN
    SELECT count(*), min(id) INTO matches, owner_id FROM "user"
      WHERE lower(email) IN (
        SELECT lower(trim(value)) FROM unnest(string_to_array(
          coalesce(current_setting('hataraku.admin_emails', true), ''), ','
        )) AS value WHERE trim(value) <> ''
      );
    IF matches <> 1 THEN
      RAISE EXCEPTION 'Cannot identify exactly one content owner from ADMIN_EMAILS';
    END IF;
  END IF;
  IF owner_id IS NULL THEN
    IF EXISTS (SELECT 1 FROM posts UNION ALL SELECT 1 FROM projects UNION ALL
      SELECT 1 FROM micro_posts UNION ALL SELECT 1 FROM diary_entries UNION ALL
      SELECT 1 FROM albums UNION ALL SELECT 1 FROM changelog_entries UNION ALL SELECT 1 FROM api_tokens) THEN
      RAISE EXCEPTION 'Existing content requires an identified owner';
    END IF;
    RETURN;
  END IF;
  INSERT INTO user_roles (user_id, role) SELECT id, CASE WHEN id = owner_id THEN 'admin' ELSE 'reader' END FROM "user";
  INSERT INTO author_profiles (user_id, display_name, slug)
    SELECT id, coalesce(nullif((SELECT author FROM site_profile WHERE id = 1), ''), name),
      'author-' || substr(md5(id), 1, 16) FROM "user" WHERE id = owner_id;
  UPDATE posts SET author_id = owner_id;
  UPDATE projects SET author_id = owner_id;
  UPDATE micro_posts SET author_id = owner_id;
  UPDATE diary_entries SET author_id = owner_id;
  UPDATE albums SET author_id = owner_id;
  UPDATE changelog_entries SET author_id = owner_id;
  UPDATE api_tokens SET user_id = owner_id;
  INSERT INTO post_authors (post_id, user_id, role, position) SELECT id, owner_id, 'primary', 0 FROM posts;
END $bootstrap$;
--> statement-breakpoint
ALTER TABLE api_tokens ALTER COLUMN user_id SET NOT NULL;
--> statement-breakpoint
ALTER TABLE posts ALTER COLUMN author_id SET NOT NULL;
--> statement-breakpoint
ALTER TABLE projects ALTER COLUMN author_id SET NOT NULL;
--> statement-breakpoint
ALTER TABLE micro_posts ALTER COLUMN author_id SET NOT NULL;
--> statement-breakpoint
ALTER TABLE diary_entries ALTER COLUMN author_id SET NOT NULL;
--> statement-breakpoint
ALTER TABLE albums ALTER COLUMN author_id SET NOT NULL;
--> statement-breakpoint
ALTER TABLE changelog_entries ALTER COLUMN author_id SET NOT NULL;
--> statement-breakpoint
UPDATE site_profile SET name = '玖弦小站', name_en = NULL,
  tagline = '可那些没有天赋的人呢  譬如我' WHERE id = 1;
--> statement-breakpoint
UPDATE site_profile SET hero = jsonb_set(hero, '{title}', to_jsonb(
  replace(replace(hero->>'title', '夜行栈', '玖弦小站'), 'NightStack', '玖弦小站')
)) WHERE id = 1 AND (hero->>'title' LIKE '%夜行栈%' OR hero->>'title' ILIKE '%NightStack%');
