import { ORPCError } from "@orpc/server";
import { and, asc, desc, eq, ilike, inArray, ne, or, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";

import type { Database } from "@hataraku/db";
import { albumPhotos, albums, devices } from "@hataraku/db/schema/media";
import type {
  Album,
  AlbumPhoto,
  Device,
  NewAlbum,
  NewDevice,
} from "@hataraku/db/schema/media";
import { diaryEntries, timelineEntries } from "@hataraku/db/schema/pages";
import type {
  DiaryEntry,
  NewDiaryEntry,
  NewTimelineEntry,
  TimelineEntry,
} from "@hataraku/db/schema/pages";

import { publicRoute } from "#src/openapi-public.ts";
import { paginate } from "#src/pagination.ts";
import {
  adminProcedure,
  assertOwnership,
  contentProcedure,
  ownershipFilter,
  publicProcedure,
} from "#src/procedures.ts";
import type { ContentActor } from "#src/procedures.ts";
import {
  ALLOWED_MIME_TYPES,
  createPresignedUpload,
  hasR2Config,
  planUpload,
  requestUploadInput,
  UPLOAD_MAX_BYTES,
  UPLOAD_PREFIXES,
} from "#src/r2.ts";
import {
  adminAlbumsListInput,
  albumIdInput,
  albumPhotoIdInput,
  albumPhotoSchema,
  albumWithPhotosSchema,
  createAlbumInput,
  createAlbumPhotoInput,
  createDiaryEntryInput,
  createDeviceInput,
  createTimelineEntryInput,
  deviceIdInput,
  deviceSchema,
  diaryEntryIdInput,
  diaryEntrySchema,
  listAlbumsInput,
  listDevicesInput,
  listDiaryInput,
  listTimelineInput,
  paginatedSchema,
  albumSchema,
  reorderAlbumPhotosInput,
  refInput,
  slugInput,
  timelineEntrySchema,
  timelineEntryIdInput,
  updateAlbumInput,
  updateAlbumPhotoInput,
  updateDiaryEntryInput,
  updateDeviceInput,
  updateTimelineEntryInput,
  uploadPolicySchema,
  uploadTicketSchema,
} from "#src/schemas.ts";
import { resolveSlug } from "#src/slug.ts";

const MAX_INTEGER_ID = 2_147_483_647;
const NUMERIC_SEGMENT = /^\d+$/u;

/** The stored instant for the day a form sent; `null` stays `null`. */
const dayAtMidnight = (value: string | null): Date | null =>
  value === null ? null : new Date(`${value}T00:00:00.000Z`);

const publishedStamp = (date: string | null, fallback: Date): Date =>
  date === null ? fallback : (dayAtMidnight(date) ?? fallback);

const findAlbum = async (
  db: Database,
  id: number,
  actor: ContentActor
): Promise<Album> => {
  const [row] = await db
    .select()
    .from(albums)
    .where(eq(albums.id, id))
    .limit(1);

  if (row === undefined) {
    throw new ORPCError("NOT_FOUND", { message: "Album not found" });
  }

  assertOwnership(actor, row.authorId);

  return row;
};

const findPhoto = async (db: Database, id: string): Promise<AlbumPhoto> => {
  const [row] = await db
    .select()
    .from(albumPhotos)
    .where(eq(albumPhotos.id, id))
    .limit(1);

  if (row === undefined) {
    throw new ORPCError("NOT_FOUND", { message: "Photo not found" });
  }

  return row;
};

const findTimelineEntry = async (
  db: Database,
  id: string
): Promise<TimelineEntry> => {
  const [row] = await db
    .select()
    .from(timelineEntries)
    .where(eq(timelineEntries.id, id))
    .limit(1);

  if (row === undefined) {
    throw new ORPCError("NOT_FOUND", { message: "Timeline entry not found" });
  }

  return row;
};

const findDiaryEntry = async (
  db: Database,
  id: string,
  actor: ContentActor
): Promise<DiaryEntry> => {
  const [row] = await db
    .select()
    .from(diaryEntries)
    .where(eq(diaryEntries.id, id))
    .limit(1);

  if (row === undefined) {
    throw new ORPCError("NOT_FOUND", { message: "Diary entry not found" });
  }

  assertOwnership(actor, row.authorId);

  return row;
};

const findDevice = async (db: Database, id: string): Promise<Device> => {
  const [row] = await db
    .select()
    .from(devices)
    .where(eq(devices.id, id))
    .limit(1);

  if (row === undefined) {
    throw new ORPCError("NOT_FOUND", { message: "Device not found" });
  }

  return row;
};

const timelineSlugTaken = async (
  db: Database,
  slug: string,
  exceptId: string | null
): Promise<boolean> => {
  const rows = await db
    .select({ id: timelineEntries.id })
    .from(timelineEntries)
    .where(
      exceptId === null
        ? eq(timelineEntries.slug, slug)
        : and(eq(timelineEntries.slug, slug), ne(timelineEntries.id, exceptId))
    )
    .limit(1);

  return rows.length > 0;
};

const diarySlugTaken = async (
  db: Database,
  slug: string,
  exceptId: string | null
): Promise<boolean> => {
  const rows = await db
    .select({ id: diaryEntries.id })
    .from(diaryEntries)
    .where(
      exceptId === null
        ? eq(diaryEntries.slug, slug)
        : and(eq(diaryEntries.slug, slug), ne(diaryEntries.id, exceptId))
    )
    .limit(1);

  return rows.length > 0;
};

const deviceSlugTaken = async (
  db: Database,
  slug: string,
  exceptId: string | null
): Promise<boolean> => {
  const rows = await db
    .select({ id: devices.id })
    .from(devices)
    .where(
      exceptId === null
        ? eq(devices.slug, slug)
        : and(eq(devices.slug, slug), ne(devices.id, exceptId))
    )
    .limit(1);

  return rows.length > 0;
};

const albumSlugTaken = async (
  db: Database,
  slug: string,
  exceptId: number | null
): Promise<boolean> => {
  const rows = await db
    .select({ id: albums.id })
    .from(albums)
    .where(
      exceptId === null
        ? eq(albums.slug, slug)
        : and(eq(albums.slug, slug), ne(albums.id, exceptId))
    )
    .limit(1);

  return rows.length > 0;
};

const assertSlugFree = (taken: boolean): void => {
  if (taken) {
    throw new ORPCError("CONFLICT", {
      message: "That slug is already taken.",
    });
  }
};

/**
 * An album card always has a cover once it has a photo: a row without an explicit cover borrows its
 * first photo, so the grid never shows a placeholder beside a gallery that clearly has images.
 */
const withCoverFallback = async (
  db: Database,
  rows: Album[]
): Promise<Album[]> => {
  const missing = rows.flatMap((row) =>
    row.coverKey === null ? [row.id] : []
  );

  if (missing.length === 0) {
    return rows;
  }

  const photos = await db
    .select({
      albumId: albumPhotos.albumId,
      imageKey: albumPhotos.imageKey,
      thumbKey: albumPhotos.thumbKey,
    })
    .from(albumPhotos)
    .where(inArray(albumPhotos.albumId, missing))
    .orderBy(asc(albumPhotos.sortOrder), asc(albumPhotos.id));

  const covers = new Map<number, string>();

  for (const photo of photos) {
    if (!covers.has(photo.albumId)) {
      covers.set(photo.albumId, photo.thumbKey ?? photo.imageKey);
    }
  }

  return rows.map((row) =>
    row.coverKey === null
      ? { ...row, coverKey: covers.get(row.id) ?? null }
      : row
  );
};

const albumsRouter = {
  adminList: contentProcedure
    .input(adminAlbumsListInput)
    .output(paginatedSchema(albumSchema))
    .handler(async ({ context, input }) => {
      const filters: SQL[] = [];
      const owner = ownershipFilter(context.actor, albums.authorId);

      if (owner !== undefined) {
        filters.push(owner);
      }

      if (input.query !== undefined) {
        const needle = `%${input.query}%`;

        filters.push(
          or(
            ilike(albums.title, needle),
            ilike(albums.slug, needle),
            ilike(albums.description, needle)
          ) ?? sql`false`
        );
      }

      if (input.published !== undefined) {
        filters.push(eq(albums.published, input.published));
      }

      const where = filters.length === 0 ? undefined : and(...filters);

      const [rows, totalRow] = await Promise.all([
        context.db
          .select()
          .from(albums)
          .where(where)
          .orderBy(
            ...(input.sort === "created"
              ? [desc(albums.createdAt)]
              : [
                  sql`${albums.date} desc nulls last`,
                  asc(albums.sortOrder),
                  desc(albums.createdAt),
                ])
          )
          .limit(input.pageSize)
          .offset((input.page - 1) * input.pageSize),
        context.db
          .select({ total: sql<number>`count(*)::int` })
          .from(albums)
          .where(where),
      ]);

      return paginate(
        await withCoverFallback(context.db, rows),
        totalRow[0]?.total ?? 0,
        input
      );
    }),

  byId: contentProcedure
    .input(albumIdInput)
    .output(albumWithPhotosSchema)
    .handler(async ({ context, input }) => {
      const album = await findAlbum(context.db, input.id, context.actor);

      const photos = await context.db
        .select()
        .from(albumPhotos)
        .where(eq(albumPhotos.albumId, album.id))
        .orderBy(asc(albumPhotos.sortOrder), asc(albumPhotos.id));

      return { ...album, photoCount: photos.length, photos };
    }),

  byRef: publicProcedure
    .route(publicRoute("media.albums.byRef"))
    .input(refInput)
    .output(albumWithPhotosSchema)
    .handler(async ({ context, input }) => {
      const numeric = NUMERIC_SEGMENT.test(input.segment);
      const id = numeric ? Number(input.segment) : null;

      const validId =
        id !== null && Number.isSafeInteger(id) && id <= MAX_INTEGER_ID;

      let refWhere = eq(albums.slug, input.segment);

      if (numeric) {
        refWhere = validId ? eq(albums.id, id) : sql`false`;
      }

      const [album] = await context.db
        .select()
        .from(albums)
        .where(and(eq(albums.published, true), refWhere))
        .limit(1);

      if (!album || (numeric && album.slugOnly)) {
        throw new ORPCError("NOT_FOUND", { message: "Album not found" });
      }

      const photos = await context.db
        .select()
        .from(albumPhotos)
        .where(eq(albumPhotos.albumId, album.id))
        .orderBy(asc(albumPhotos.sortOrder), asc(albumPhotos.id));

      const coverKey =
        album.coverKey ?? photos[0]?.thumbKey ?? photos[0]?.imageKey ?? null;

      return { ...album, coverKey, photoCount: photos.length, photos };
    }),

  create: contentProcedure
    .input(createAlbumInput)
    .output(albumSchema)
    .handler(async ({ context, input }) => {
      const slug = resolveSlug(input.slug, input.title, "album");

      assertSlugFree(await albumSlugTaken(context.db, slug, null));

      const [row] = await context.db
        .insert(albums)
        .values({
          authorId: context.actor.userId,
          coverKey: input.coverKey,
          date: input.date,
          description: input.description,
          published: input.published,
          publishedAt: input.published ? new Date() : null,
          slug,
          sortOrder: input.sortOrder,
          tags: input.tags,
          title: input.title,
        })
        .returning();

      if (row === undefined) {
        throw new ORPCError("INTERNAL_SERVER_ERROR", {
          message: "The album was not stored.",
        });
      }

      return row;
    }),

  list: publicProcedure
    .route(publicRoute("media.albums.list"))
    .input(listAlbumsInput)
    .output(paginatedSchema(albumSchema))
    .handler(async ({ context, input }) => {
      const filters: SQL[] = [eq(albums.published, true)];

      if (input.tag !== undefined) {
        filters.push(sql`${albums.tags} @> array[${input.tag}]::text[]`);
      }

      const where = and(...filters);

      const [rows, totalRow] = await Promise.all([
        context.db
          .select()
          .from(albums)
          .where(where)
          .orderBy(
            sql`${albums.date} desc nulls last`,
            asc(albums.sortOrder),
            desc(albums.createdAt)
          )
          .limit(input.pageSize)
          .offset((input.page - 1) * input.pageSize),
        context.db
          .select({ total: sql<number>`count(*)::int` })
          .from(albums)
          .where(where),
      ]);

      return paginate(
        await withCoverFallback(context.db, rows),
        totalRow[0]?.total ?? 0,
        input
      );
    }),

  photos: {
    create: contentProcedure
      .input(createAlbumPhotoInput)
      .output(albumPhotoSchema)
      .handler(async ({ context, input }) => {
        await findAlbum(context.db, input.albumId, context.actor);

        const [row] = await context.db
          .insert(albumPhotos)
          .values({
            albumId: input.albumId,
            description: input.description,
            height: input.height,
            imageKey: input.imageKey,
            sortOrder: input.sortOrder,
            takenAt: dayAtMidnight(input.takenAt),
            thumbKey: input.thumbKey,
            title: input.title,
            width: input.width,
          })
          .returning();

        if (row === undefined) {
          throw new ORPCError("INTERNAL_SERVER_ERROR", {
            message: "The photo was not stored.",
          });
        }

        return row;
      }),

    remove: contentProcedure
      .input(albumPhotoIdInput)
      .output(albumPhotoSchema)
      .handler(async ({ context, input }) => {
        const photo = await findPhoto(context.db, input.id);
        await findAlbum(context.db, photo.albumId, context.actor);

        const coverFilter =
          photo.thumbKey === null
            ? eq(albums.coverKey, photo.imageKey)
            : or(
                eq(albums.coverKey, photo.imageKey),
                eq(albums.coverKey, photo.thumbKey)
              );

        const [row] = await context.db.transaction(async (tx) => {
          await tx
            .update(albums)
            .set({ coverKey: null })
            .where(and(eq(albums.id, photo.albumId), coverFilter));

          return await tx
            .delete(albumPhotos)
            .where(eq(albumPhotos.id, input.id))
            .returning();
        });

        if (row === undefined) {
          throw new ORPCError("NOT_FOUND", { message: "Photo not found" });
        }

        return row;
      }),

    /**
     * Stores the exact order the editor shows. The album's whole set is required, so a stale page
     * cannot silently drop a photo added in another tab; the transaction keeps the sequence atomic.
     */
    reorder: contentProcedure
      .input(reorderAlbumPhotosInput)
      .output(albumPhotoSchema.array())
      .handler(async ({ context, input }) => {
        await findAlbum(context.db, input.albumId, context.actor);

        const rows = await context.db
          .select({ id: albumPhotos.id })
          .from(albumPhotos)
          .where(eq(albumPhotos.albumId, input.albumId));

        const unique = new Set(input.photoIds);

        if (
          unique.size !== input.photoIds.length ||
          rows.length !== input.photoIds.length ||
          rows.some((row) => !unique.has(row.id))
        ) {
          throw new ORPCError("BAD_REQUEST", {
            message: "The reordered list must name every photo in the album.",
          });
        }

        await context.db.transaction(async (tx) => {
          await Promise.all(
            input.photoIds.map(
              async (id, index) =>
                await tx
                  .update(albumPhotos)
                  .set({ sortOrder: index })
                  .where(eq(albumPhotos.id, id))
            )
          );
        });

        return await context.db
          .select()
          .from(albumPhotos)
          .where(eq(albumPhotos.albumId, input.albumId))
          .orderBy(asc(albumPhotos.sortOrder), asc(albumPhotos.id));
      }),

    update: contentProcedure
      .input(updateAlbumPhotoInput)
      .output(albumPhotoSchema)
      .handler(async ({ context, input }) => {
        const { id, takenAt, ...changes } = input;

        const photo = await findPhoto(context.db, id);
        await findAlbum(context.db, photo.albumId, context.actor);

        const stored: Partial<AlbumPhoto> = { ...changes };

        if (takenAt !== undefined) {
          stored.takenAt = dayAtMidnight(takenAt);
        }

        const [row] = await context.db
          .update(albumPhotos)
          .set(stored)
          .where(eq(albumPhotos.id, id))
          .returning();

        if (row === undefined) {
          throw new ORPCError("NOT_FOUND", { message: "Photo not found" });
        }

        return row;
      }),
  },

  remove: contentProcedure
    .input(albumIdInput)
    .output(albumSchema)
    .handler(async ({ context, input }) => {
      await findAlbum(context.db, input.id, context.actor);

      const [row] = await context.db
        .delete(albums)
        .where(eq(albums.id, input.id))
        .returning();

      if (row === undefined) {
        throw new ORPCError("NOT_FOUND", { message: "Album not found" });
      }

      return row;
    }),

  update: contentProcedure
    .input(updateAlbumInput)
    .output(albumSchema)
    .handler(async ({ context, input }) => {
      const { id, slug, ...changes } = input;
      const existing = await findAlbum(context.db, id, context.actor);

      const stored: Partial<NewAlbum> = { ...changes };

      if (changes.published !== undefined) {
        stored.publishedAt = changes.published
          ? (existing.publishedAt ?? new Date())
          : null;
      }

      if (slug !== undefined) {
        const next = resolveSlug(
          slug,
          changes.title ?? existing.title,
          "album"
        );

        assertSlugFree(await albumSlugTaken(context.db, next, id));
        stored.slug = next;
      }

      const [row] = await context.db
        .update(albums)
        .set(stored)
        .where(eq(albums.id, id))
        .returning();

      if (row === undefined) {
        throw new ORPCError("NOT_FOUND", { message: "Album not found" });
      }

      return row;
    }),
};

const uploadsRouter = {
  /** What the form shows before a file is chosen: accepted types, the size cap, the prefixes. */
  policy: contentProcedure.output(uploadPolicySchema).handler(() => ({
    allowedMimeTypes: [...ALLOWED_MIME_TYPES],
    maxBytes: UPLOAD_MAX_BYTES,
    prefixes: [...UPLOAD_PREFIXES],
  })),

  /**
   * Signs one PUT for one image. The browser sends the bytes straight to R2, so this answers with a
   * short-lived URL and the object key the form stores; the R2 credentials stay on the server.
   */
  presign: contentProcedure
    .input(requestUploadInput)
    .output(uploadTicketSchema)
    .handler(async ({ context, input }) => {
      if (
        context.actor.role === "author" &&
        !["posts", "projects", "micro", "diary", "albums", "uploads"].includes(
          input.prefix
        )
      ) {
        throw new ORPCError("FORBIDDEN");
      }

      const plan = planUpload(input);

      if (plan === null) {
        throw new ORPCError("UNSUPPORTED_MEDIA_TYPE", {
          message: `${input.contentType} is not an image this deployment accepts. Allowed: ${ALLOWED_MIME_TYPES.join(", ")}.`,
        });
      }

      if (!hasR2Config()) {
        throw new ORPCError("SERVICE_UNAVAILABLE", {
          message:
            "Object storage is not configured on this deployment, so uploads are unavailable.",
        });
      }

      return await createPresignedUpload(plan);
    }),
};

const devicesRouter = {
  adminList: adminProcedure
    .output(deviceSchema.array())
    .handler(({ context }) =>
      context.db
        .select()
        .from(devices)
        .orderBy(asc(devices.sortOrder), asc(devices.name))
    ),

  byId: adminProcedure
    .input(deviceIdInput)
    .output(deviceSchema)
    .handler(
      async ({ context, input }) => await findDevice(context.db, input.id)
    ),

  create: adminProcedure
    .input(createDeviceInput)
    .output(deviceSchema)
    .handler(async ({ context, input }) => {
      const slug = resolveSlug(input.slug, input.name, "device");

      assertSlugFree(await deviceSlugTaken(context.db, slug, null));

      const [row] = await context.db
        .insert(devices)
        .values({
          brand: input.brand,
          category: input.category,
          description: input.description,
          imageKey: input.imageKey,
          link: input.link,
          name: input.name,
          published: input.published,
          slug,
          sortOrder: input.sortOrder,
          specs: input.specs,
          status: input.status,
          tags: input.tags,
        })
        .returning();

      if (row === undefined) {
        throw new ORPCError("INTERNAL_SERVER_ERROR", {
          message: "The device was not stored.",
        });
      }

      return row;
    }),

  list: publicProcedure
    .route(publicRoute("media.devices.list"))
    .input(listDevicesInput)
    .output(paginatedSchema(deviceSchema))
    .handler(async ({ context, input }) => {
      const filters: SQL[] = [eq(devices.published, true)];

      if (input.category !== undefined) {
        filters.push(eq(devices.category, input.category));
      }

      const where = and(...filters);

      const [rows, totalRow] = await Promise.all([
        context.db
          .select()
          .from(devices)
          .where(where)
          .orderBy(asc(devices.sortOrder), asc(devices.name))
          .limit(input.pageSize)
          .offset((input.page - 1) * input.pageSize),
        context.db
          .select({ total: sql<number>`count(*)::int` })
          .from(devices)
          .where(where),
      ]);

      return paginate(rows, totalRow[0]?.total ?? 0, input);
    }),

  remove: adminProcedure
    .input(deviceIdInput)
    .output(deviceSchema)
    .handler(async ({ context, input }) => {
      await findDevice(context.db, input.id);

      const [row] = await context.db
        .delete(devices)
        .where(eq(devices.id, input.id))
        .returning();

      if (row === undefined) {
        throw new ORPCError("NOT_FOUND", { message: "Device not found" });
      }

      return row;
    }),

  update: adminProcedure
    .input(updateDeviceInput)
    .output(deviceSchema)
    .handler(async ({ context, input }) => {
      const { id, slug, ...changes } = input;
      const existing = await findDevice(context.db, id);
      const stored: Partial<NewDevice> = { ...changes };

      if (slug !== undefined) {
        const next = resolveSlug(slug, changes.name ?? existing.name, "device");

        assertSlugFree(await deviceSlugTaken(context.db, next, id));
        stored.slug = next;
      }

      const [row] = await context.db
        .update(devices)
        .set(stored)
        .where(eq(devices.id, id))
        .returning();

      if (row === undefined) {
        throw new ORPCError("NOT_FOUND", { message: "Device not found" });
      }

      return row;
    }),
};

const diaryRouter = {
  adminList: contentProcedure
    .output(diaryEntrySchema.array())
    .handler(({ context }) =>
      context.db
        .select()
        .from(diaryEntries)
        .where(ownershipFilter(context.actor, diaryEntries.authorId))
        .orderBy(
          sql`${diaryEntries.date} desc nulls last`,
          desc(diaryEntries.createdAt)
        )
    ),

  byId: contentProcedure
    .input(diaryEntryIdInput)
    .output(diaryEntrySchema)
    .handler(
      async ({ context, input }) =>
        await findDiaryEntry(context.db, input.id, context.actor)
    ),

  bySlug: publicProcedure
    .route(publicRoute("media.diary.bySlug"))
    .input(slugInput)
    .output(diaryEntrySchema)
    .handler(async ({ context, input }) => {
      const [row] = await context.db
        .select()
        .from(diaryEntries)
        .where(
          and(
            eq(diaryEntries.published, true),
            eq(diaryEntries.slug, input.slug)
          )
        )
        .limit(1);

      if (row === undefined) {
        throw new ORPCError("NOT_FOUND", { message: "Diary entry not found" });
      }

      return row;
    }),

  create: contentProcedure
    .input(createDiaryEntryInput)
    .output(diaryEntrySchema)
    .handler(async ({ context, input }) => {
      const slug = resolveSlug(
        input.slug,
        input.title ?? input.content,
        "diary"
      );

      assertSlugFree(await diarySlugTaken(context.db, slug, null));

      const [row] = await context.db
        .insert(diaryEntries)
        .values({
          authorId: context.actor.userId,
          content: input.content,
          date: input.date,
          imageKeys: input.imageKeys,
          location: input.location,
          mood: input.mood,
          published: input.published,
          publishedAt: input.published
            ? publishedStamp(input.date, new Date())
            : null,
          slug,
          tags: input.tags,
          title: input.title,
          weather: input.weather,
        })
        .returning();

      if (row === undefined) {
        throw new ORPCError("INTERNAL_SERVER_ERROR", {
          message: "The diary entry was not stored.",
        });
      }

      return row;
    }),

  list: publicProcedure
    .route(publicRoute("media.diary.list"))
    .input(listDiaryInput)
    .output(paginatedSchema(diaryEntrySchema))
    .handler(async ({ context, input }) => {
      const filters: SQL[] = [eq(diaryEntries.published, true)];

      if (input.tag !== undefined) {
        filters.push(sql`${diaryEntries.tags} @> array[${input.tag}]::text[]`);
      }

      if (input.from !== undefined) {
        filters.push(sql`${diaryEntries.date} >= ${input.from}::date`);
      }

      if (input.to !== undefined) {
        filters.push(sql`${diaryEntries.date} <= ${input.to}::date`);
      }

      const where = and(...filters);

      const [rows, totalRow] = await Promise.all([
        context.db
          .select()
          .from(diaryEntries)
          .where(where)
          .orderBy(desc(diaryEntries.date), desc(diaryEntries.createdAt))
          .limit(input.pageSize)
          .offset((input.page - 1) * input.pageSize),
        context.db
          .select({ total: sql<number>`count(*)::int` })
          .from(diaryEntries)
          .where(where),
      ]);

      return paginate(rows, totalRow[0]?.total ?? 0, input);
    }),

  remove: contentProcedure
    .input(diaryEntryIdInput)
    .output(diaryEntrySchema)
    .handler(async ({ context, input }) => {
      await findDiaryEntry(context.db, input.id, context.actor);

      const [row] = await context.db
        .delete(diaryEntries)
        .where(eq(diaryEntries.id, input.id))
        .returning();

      if (row === undefined) {
        throw new ORPCError("NOT_FOUND", {
          message: "Diary entry not found",
        });
      }

      return row;
    }),

  update: contentProcedure
    .input(updateDiaryEntryInput)
    .output(diaryEntrySchema)
    .handler(async ({ context, input }) => {
      const { id, slug, ...changes } = input;
      const existing = await findDiaryEntry(context.db, id, context.actor);
      const stored: Partial<NewDiaryEntry> = { ...changes };
      const published = changes.published ?? existing.published;
      const date = changes.date === undefined ? existing.date : changes.date;

      stored.publishedAt = published
        ? publishedStamp(date, existing.publishedAt ?? new Date())
        : null;

      if (slug !== undefined) {
        const next = resolveSlug(
          slug,
          changes.title ??
            existing.title ??
            changes.content ??
            existing.content,
          "diary"
        );

        assertSlugFree(await diarySlugTaken(context.db, next, id));
        stored.slug = next;
      }

      const [row] = await context.db
        .update(diaryEntries)
        .set(stored)
        .where(eq(diaryEntries.id, id))
        .returning();

      if (row === undefined) {
        throw new ORPCError("NOT_FOUND", {
          message: "Diary entry not found",
        });
      }

      return row;
    }),
};

export const mediaRouter = {
  albums: albumsRouter,
  devices: devicesRouter,
  diary: diaryRouter,
  timeline: {
    adminList: adminProcedure
      .output(timelineEntrySchema.array())
      .handler(({ context }) =>
        context.db
          .select()
          .from(timelineEntries)
          .orderBy(
            sql`${timelineEntries.date} desc nulls last`,
            asc(timelineEntries.sortOrder),
            desc(timelineEntries.createdAt)
          )
      ),

    byId: adminProcedure
      .input(timelineEntryIdInput)
      .output(timelineEntrySchema)
      .handler(
        async ({ context, input }) =>
          await findTimelineEntry(context.db, input.id)
      ),

    create: adminProcedure
      .input(createTimelineEntryInput)
      .output(timelineEntrySchema)
      .handler(async ({ context, input }) => {
        const slug = resolveSlug(input.slug, input.title, "timeline");

        assertSlugFree(await timelineSlugTaken(context.db, slug, null));

        const [row] = await context.db
          .insert(timelineEntries)
          .values({
            category: input.category,
            date: input.date,
            description: input.description,
            highlight: input.highlight,
            link: input.link,
            published: input.published,
            slug,
            sortOrder: input.sortOrder,
            title: input.title,
          })
          .returning();

        if (row === undefined) {
          throw new ORPCError("INTERNAL_SERVER_ERROR", {
            message: "The timeline entry was not stored.",
          });
        }

        return row;
      }),

    list: publicProcedure
      .route(publicRoute("media.timeline.list"))
      .input(listTimelineInput)
      .output(paginatedSchema(timelineEntrySchema))
      .handler(async ({ context, input }) => {
        const filters: SQL[] = [eq(timelineEntries.published, true)];

        if (input.category !== undefined) {
          filters.push(eq(timelineEntries.category, input.category));
        }

        const where = and(...filters);

        const [rows, totalRow] = await Promise.all([
          context.db
            .select()
            .from(timelineEntries)
            .where(where)
            .orderBy(desc(timelineEntries.date), asc(timelineEntries.sortOrder))
            .limit(input.pageSize)
            .offset((input.page - 1) * input.pageSize),
          context.db
            .select({ total: sql<number>`count(*)::int` })
            .from(timelineEntries)
            .where(where),
        ]);

        return paginate(rows, totalRow[0]?.total ?? 0, input);
      }),

    remove: adminProcedure
      .input(timelineEntryIdInput)
      .output(timelineEntrySchema)
      .handler(async ({ context, input }) => {
        await findTimelineEntry(context.db, input.id);

        const [row] = await context.db
          .delete(timelineEntries)
          .where(eq(timelineEntries.id, input.id))
          .returning();

        if (row === undefined) {
          throw new ORPCError("NOT_FOUND", {
            message: "Timeline entry not found",
          });
        }

        return row;
      }),

    update: adminProcedure
      .input(updateTimelineEntryInput)
      .output(timelineEntrySchema)
      .handler(async ({ context, input }) => {
        const { id, slug, ...changes } = input;
        const existing = await findTimelineEntry(context.db, id);
        const stored: Partial<NewTimelineEntry> = { ...changes };

        if (slug !== undefined) {
          const next = resolveSlug(
            slug,
            changes.title ?? existing.title,
            "timeline"
          );

          assertSlugFree(await timelineSlugTaken(context.db, next, id));
          stored.slug = next;
        }

        const [row] = await context.db
          .update(timelineEntries)
          .set(stored)
          .where(eq(timelineEntries.id, id))
          .returning();

        if (row === undefined) {
          throw new ORPCError("NOT_FOUND", {
            message: "Timeline entry not found",
          });
        }

        return row;
      }),
  },
  uploads: uploadsRouter,
};
