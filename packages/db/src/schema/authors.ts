import { sql } from "drizzle-orm";
import {
  check,
  integer,
  primaryKey,
  snakeCase,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { user } from "#src/schema/auth.ts";
import { posts } from "#src/schema/posts.ts";

export const ROLES = ["reader", "author", "editor", "admin"] as const;

export type UserRole = (typeof ROLES)[number];

export const userRoles = snakeCase.table(
  "user_roles",
  {
    role: text().$type<UserRole>().notNull().default("reader"),
    userId: text()
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    check(
      "user_roles_role_check",
      sql`${table.role} in ('reader', 'author', 'editor', 'admin')`
    ),
  ]
);

export const authorProfiles = snakeCase.table(
  "author_profiles",
  {
    bio: text(),
    displayName: text().notNull(),
    links: text()
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    slug: text().notNull(),
    status: text().$type<"active" | "inactive">().notNull().default("active"),
    userId: text()
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("author_profiles_slug_key").on(table.slug),
    check(
      "author_profiles_status_check",
      sql`${table.status} in ('active', 'inactive')`
    ),
  ]
);

export const postAuthors = snakeCase.table(
  "post_authors",
  {
    position: integer().notNull(),
    postId: integer()
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    role: text().$type<"primary" | "coauthor">().notNull(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
  },
  (table) => [
    primaryKey({ columns: [table.postId, table.userId] }),
    uniqueIndex("post_authors_position_key").on(table.postId, table.position),
    check(
      "post_authors_role_check",
      sql`(${table.position} = 0 and ${table.role} = 'primary') or (${table.position} > 0 and ${table.role} = 'coauthor')`
    ),
  ]
);

export const authorInvitations = snakeCase.table("author_invitations", {
  email: text().primaryKey(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
});
