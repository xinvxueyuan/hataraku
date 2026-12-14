CREATE INDEX "micro_posts_tags_idx" ON "micro_posts" USING gin ("tags");--> statement-breakpoint
CREATE INDEX "albums_tags_idx" ON "albums" USING gin ("tags");--> statement-breakpoint
CREATE INDEX "diary_entries_tags_idx" ON "diary_entries" USING gin ("tags");