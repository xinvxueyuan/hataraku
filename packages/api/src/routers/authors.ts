import { createHash } from "node:crypto";

import { ORPCError } from "@orpc/server";
import { and, asc, eq, gt, inArray, sql } from "drizzle-orm";
import { z } from "zod";

import type { Database } from "@hataraku/db";
import { user } from "@hataraku/db/schema/auth";
import {
  authorInvitations,
  authorProfiles,
  postAuthors,
  ROLES,
  userRoles,
} from "@hataraku/db/schema/authors";
import {
  changelogEntries,
  microPosts,
  projects,
} from "@hataraku/db/schema/content";
import { albums } from "@hataraku/db/schema/media";
import { diaryEntries } from "@hataraku/db/schema/pages";
import { posts } from "@hataraku/db/schema/posts";

import {
  adminProcedure,
  contentProcedure,
  editorProcedure,
  protectedProcedure,
  publicProcedure,
} from "#src/procedures.ts";

const slug = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u);

const profileInput = z.object({
  bio: z.string().trim().max(1000).nullable(),
  displayName: z.string().trim().min(1).max(100),
  links: z
    .array(z.url().refine((value) => /^https?:\/\//u.test(value)))
    .max(10),
  slug,
});

const profileSchema = profileInput.extend({
  avatar: z.string().nullable(),
  role: z.enum(ROLES),
  userId: z.string(),
  workCount: z.int(),
});

const profileSelect = {
  avatar: user.image,
  bio: authorProfiles.bio,
  displayName: authorProfiles.displayName,
  links: authorProfiles.links,
  role: userRoles.role,
  slug: authorProfiles.slug,
  userId: authorProfiles.userId,
  workCount: sql<number>`(
    (select count(*) from post_authors a join posts p on p.id = a.post_id
      where a.user_id = "author_profiles"."user_id" and p.published and not p.draft)
    + (select count(*) from projects p where p.author_id = "author_profiles"."user_id" and p.published)
    + (select count(*) from micro_posts p where p.author_id = "author_profiles"."user_id" and p.published)
    + (select count(*) from diary_entries p where p.author_id = "author_profiles"."user_id" and p.published)
    + (select count(*) from albums p where p.author_id = "author_profiles"."user_id" and p.published)
    + (select count(*) from changelog_entries p where p.author_id = "author_profiles"."user_id")
  )::int`,
};

const profiles = (db: Database) =>
  db
    .select(profileSelect)
    .from(authorProfiles)
    .innerJoin(user, eq(user.id, authorProfiles.userId))
    .innerJoin(userRoles, eq(userRoles.userId, authorProfiles.userId));

const ensureProfile = async (
  db: Pick<Database, "insert" | "select">,
  userId: string
) => {
  const [account] = await db
    .select({ name: user.name })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);

  if (account === undefined) {
    throw new ORPCError("NOT_FOUND");
  }

  const suffix = createHash("sha256").update(userId).digest("hex").slice(0, 16);
  await db
    .insert(authorProfiles)
    .values({
      displayName: account.name,
      slug: `author-${suffix}`,
      userId,
    })
    .onConflictDoNothing({ target: authorProfiles.userId });
};

export const authorsRouter = {
  acceptInvite: protectedProcedure.handler(async ({ context }) => {
    if (!context.session.user.emailVerified) {
      throw new ORPCError("FORBIDDEN", {
        message: "Verify your email before accepting an invitation.",
      });
    }

    await context.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(73492301)`);

      const [current] = await tx
        .select({ role: userRoles.role })
        .from(userRoles)
        .where(eq(userRoles.userId, context.session.user.id))
        .limit(1);

      if (current !== undefined && current.role !== "reader") {
        throw new ORPCError("CONFLICT", {
          message: "This account already has writing access.",
        });
      }

      const [invite] = await tx
        .delete(authorInvitations)
        .where(
          and(
            eq(
              authorInvitations.email,
              context.session.user.email.toLowerCase()
            ),
            gt(authorInvitations.expiresAt, new Date())
          )
        )
        .returning();

      if (invite === undefined) {
        throw new ORPCError("NOT_FOUND");
      }

      await ensureProfile(tx, context.session.user.id);
      await tx
        .update(authorProfiles)
        .set({ status: "active" })
        .where(eq(authorProfiles.userId, context.session.user.id));
      await tx
        .insert(userRoles)
        .values({ role: "author", userId: context.session.user.id })
        .onConflictDoUpdate({
          set: { role: "author" },
          target: userRoles.userId,
        });
    });

    return { ok: true };
  }),
  adminList: adminProcedure.handler(({ context }) =>
    context.db
      .select({
        bio: authorProfiles.bio,
        displayName: authorProfiles.displayName,
        email: user.email,
        links: authorProfiles.links,
        name: user.name,
        role: userRoles.role,
        slug: authorProfiles.slug,
        status: authorProfiles.status,
        userId: user.id,
      })
      .from(user)
      .leftJoin(userRoles, eq(userRoles.userId, user.id))
      .leftJoin(authorProfiles, eq(authorProfiles.userId, user.id))
      .orderBy(asc(user.email))
  ),
  bySlug: publicProcedure
    .input(z.object({ slug }))
    .output(profileSchema)
    .handler(async ({ context, input }) => {
      const [profile] = await profiles(context.db)
        .where(
          and(
            eq(authorProfiles.slug, input.slug),
            eq(authorProfiles.status, "active"),
            inArray(userRoles.role, ["author", "editor", "admin"])
          )
        )
        .limit(1);

      if (profile === undefined) {
        throw new ORPCError("NOT_FOUND");
      }

      return profile;
    }),
  byUserId: publicProcedure
    .input(z.object({ userId: z.string() }))
    .output(profileSchema.nullable())
    .handler(async ({ context, input }) => {
      const [profile] = await profiles(context.db)
        .where(
          and(
            eq(authorProfiles.userId, input.userId),
            eq(authorProfiles.status, "active"),
            inArray(userRoles.role, ["author", "editor", "admin"])
          )
        )
        .limit(1);

      return profile ?? null;
    }),
  editProfile: adminProcedure
    .input(profileInput.extend({ userId: z.string().min(1) }))
    .handler(async ({ context, input }) => {
      const { userId, ...fields } = input;

      const rows = await context.db
        .update(authorProfiles)
        .set(fields)
        .where(eq(authorProfiles.userId, userId))
        .returning({ userId: authorProfiles.userId });

      if (rows.length === 0) {
        throw new ORPCError("NOT_FOUND");
      }

      return { ok: true };
    }),
  editorList: editorProcedure
    .output(
      z.array(
        z.object({
          displayName: z.string(),
          status: z.enum(["active", "inactive"]),
          userId: z.string(),
        })
      )
    )
    .handler(({ context }) =>
      context.db
        .select({
          displayName: authorProfiles.displayName,
          status: authorProfiles.status,
          userId: authorProfiles.userId,
        })
        .from(authorProfiles)
        .orderBy(asc(authorProfiles.displayName), asc(authorProfiles.userId))
    ),
  invite: adminProcedure
    .input(z.object({ email: z.email().trim().toLowerCase() }))
    .handler(async ({ context, input }) => {
      if (context.sendAuthorInvitation === undefined) {
        throw new Error("Invitation mail is not configured.");
      }

      const expiresAt = new Date(Date.now() + 7 * 86_400_000);
      await context.db
        .insert(authorInvitations)
        .values({ email: input.email, expiresAt })
        .onConflictDoUpdate({
          set: { expiresAt },
          target: authorInvitations.email,
        });

      try {
        await context.sendAuthorInvitation(input.email);
      } catch (error) {
        await context.db
          .delete(authorInvitations)
          .where(
            and(
              eq(authorInvitations.email, input.email),
              eq(authorInvitations.expiresAt, expiresAt)
            )
          );
        throw error;
      }

      return { ok: true };
    }),
  list: publicProcedure.output(profileSchema.array()).handler(({ context }) =>
    profiles(context.db)
      .where(
        and(
          eq(authorProfiles.status, "active"),
          inArray(userRoles.role, ["author", "editor", "admin"])
        )
      )
      .orderBy(asc(authorProfiles.displayName), asc(authorProfiles.slug))
  ),
  me: protectedProcedure.handler(async ({ context }) => {
    const [role] = await context.db
      .select({ role: userRoles.role })
      .from(userRoles)
      .where(eq(userRoles.userId, context.session.user.id))
      .limit(1);

    const [invite] = await context.db
      .select({ email: authorInvitations.email })
      .from(authorInvitations)
      .where(
        and(
          eq(authorInvitations.email, context.session.user.email.toLowerCase()),
          gt(authorInvitations.expiresAt, new Date())
        )
      )
      .limit(1);

    return { invited: invite !== undefined, role: role?.role ?? "reader" };
  }),
  setRole: adminProcedure
    .input(z.object({ role: z.enum(ROLES), userId: z.string().min(1) }))
    .handler(async ({ context, input }) => {
      await context.db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(73492301)`);

        const [current] = await tx
          .select({ role: userRoles.role })
          .from(userRoles)
          .where(eq(userRoles.userId, input.userId))
          .limit(1);

        if (current?.role === "admin" && input.role !== "admin") {
          const admins = await tx
            .select({ id: userRoles.userId })
            .from(userRoles)
            .where(eq(userRoles.role, "admin"));

          if (admins.length <= 1) {
            throw new ORPCError("CONFLICT", {
              message: "The last administrator cannot be demoted.",
            });
          }
        }

        if (input.role === "reader") {
          await tx
            .update(authorProfiles)
            .set({ status: "inactive" })
            .where(eq(authorProfiles.userId, input.userId));
        } else {
          await ensureProfile(tx, input.userId);
          await tx
            .update(authorProfiles)
            .set({ status: "active" })
            .where(eq(authorProfiles.userId, input.userId));
        }

        await tx
          .insert(userRoles)
          .values(input)
          .onConflictDoUpdate({
            set: { role: input.role },
            target: userRoles.userId,
          });
      });

      return { ok: true };
    }),
  updateProfile: contentProcedure
    .input(profileInput)
    .handler(async ({ context, input }) => {
      await context.db
        .update(authorProfiles)
        .set(input)
        .where(eq(authorProfiles.userId, context.actor.userId));

      return { ok: true };
    }),
  works: publicProcedure
    .input(z.object({ slug }))
    .handler(async ({ context, input }) => {
      const [profile] = await context.db
        .select({ userId: authorProfiles.userId })
        .from(authorProfiles)
        .innerJoin(userRoles, eq(userRoles.userId, authorProfiles.userId))
        .where(
          and(
            eq(authorProfiles.slug, input.slug),
            eq(authorProfiles.status, "active"),
            inArray(userRoles.role, ["author", "editor", "admin"])
          )
        )
        .limit(1);

      if (profile === undefined) {
        throw new ORPCError("NOT_FOUND");
      }

      const id = profile.userId;

      const [articles, projectRows, notes, diary, albumRows, changes] =
        await Promise.all([
          context.db
            .select({
              id: posts.id,
              slug: posts.slug,
              slugOnly: posts.slugOnly,
              title: posts.title,
            })
            .from(posts)
            .innerJoin(postAuthors, eq(postAuthors.postId, posts.id))
            .where(
              and(
                eq(postAuthors.userId, id),
                eq(posts.published, true),
                eq(posts.draft, false)
              )
            )
            .orderBy(sql`posts.published_at desc nulls last`)
            .limit(100),
          context.db
            .select({ slug: projects.slug, title: projects.title })
            .from(projects)
            .where(and(eq(projects.authorId, id), eq(projects.published, true)))
            .limit(100),
          context.db
            .select({ slug: microPosts.slug, title: microPosts.content })
            .from(microPosts)
            .where(
              and(eq(microPosts.authorId, id), eq(microPosts.published, true))
            )
            .limit(100),
          context.db
            .select({ slug: diaryEntries.slug, title: diaryEntries.title })
            .from(diaryEntries)
            .where(
              and(
                eq(diaryEntries.authorId, id),
                eq(diaryEntries.published, true)
              )
            )
            .limit(100),
          context.db
            .select({
              id: albums.id,
              slug: albums.slug,
              slugOnly: albums.slugOnly,
              title: albums.title,
            })
            .from(albums)
            .where(and(eq(albums.authorId, id), eq(albums.published, true)))
            .limit(100),
          context.db
            .select({
              slug: changelogEntries.slug,
              title: changelogEntries.title,
            })
            .from(changelogEntries)
            .where(eq(changelogEntries.authorId, id))
            .limit(100),
        ]);

      return {
        albums: albumRows,
        articles,
        changes,
        diary,
        notes,
        projects: projectRows,
      };
    }),
};
