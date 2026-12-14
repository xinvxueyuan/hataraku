import { desc, eq } from "drizzle-orm";
import { describe, expect, it } from "vite-plus/test";

import { albumPhotos } from "@hataraku/db/schema/media";

import { createClient, db, signUp } from "../support/api.ts";

const anonymous = createClient();
const outsider = await signUp({ adminEmails: "owner@example.com" });

type Client = ReturnType<typeof createClient>;

const MISSING_PHOTO_ID = "00000000-0000-4000-8000-000000000000";

const title = () => `Album ${crypto.randomUUID().slice(0, 8)}`;

const album = () => ({
  date: "2026-12-01",
  description: "一次测试相册",
  published: true,
  tags: ["test"],
  title: title(),
});

const photo = (albumId: number, index = 1) => ({
  albumId,
  height: 1200,
  imageKey: `albums/test/${index}.webp`,
  title: `照片 ${index}`,
  width: 1600,
});

const PROTECTED_CALLS: readonly {
  call: (client: Client) => Promise<void>;
  name: string;
}[] = [
  {
    call: async (client) => {
      await client.media.albums.adminList({});
    },
    name: "albums.adminList",
  },
  {
    call: async (client) => {
      await client.media.albums.byId({ id: 1 });
    },
    name: "albums.byId",
  },
  {
    call: async (client) => {
      await client.media.albums.create(album());
    },
    name: "albums.create",
  },
  {
    call: async (client) => {
      await client.media.albums.update({ id: 1, title: "changed" });
    },
    name: "albums.update",
  },
  {
    call: async (client) => {
      await client.media.albums.remove({ id: 1 });
    },
    name: "albums.remove",
  },
  {
    call: async (client) => {
      await client.media.albums.photos.create(photo(1));
    },
    name: "photos.create",
  },
  {
    call: async (client) => {
      await client.media.albums.photos.update({
        id: MISSING_PHOTO_ID,
        title: "changed",
      });
    },
    name: "photos.update",
  },
  {
    call: async (client) => {
      await client.media.albums.photos.remove({ id: MISSING_PHOTO_ID });
    },
    name: "photos.remove",
  },
  {
    call: async (client) => {
      await client.media.albums.photos.reorder({
        albumId: 1,
        photoIds: [MISSING_PHOTO_ID],
      });
    },
    name: "photos.reorder",
  },
];

describe("media.albums admin write path", () => {
  it.each(PROTECTED_CALLS)(
    "rejects an anonymous $name with UNAUTHORIZED",
    async ({ call }) => {
      await expect(call(anonymous)).rejects.toMatchObject({
        code: "UNAUTHORIZED",
      });
    }
  );

  it.each(PROTECTED_CALLS)(
    "refuses a non-owner $name with FORBIDDEN",
    async ({ call }) => {
      await expect(call(outsider)).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    }
  );

  it("creates a published album that the public read path resolves", async () => {
    const owner = await signUp();
    const input = album();
    const created = await owner.media.albums.create(input);

    expect(created).toMatchObject({
      date: input.date,
      description: input.description,
      published: true,
      tags: input.tags,
      title: input.title,
    });
    expect(created.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u);
    expect(created.publishedAt).toBeInstanceOf(Date);

    const listed = await anonymous.media.albums.list({ pageSize: 50 });

    expect(listed.items.map((row) => row.id)).toContain(created.id);
    await expect(
      anonymous.media.albums.byRef({
        segment: created.slug ?? String(created.id),
      })
    ).resolves.toMatchObject({ id: created.id, title: input.title });
  });

  it("keeps a draft out of the public list until it is published", async () => {
    const owner = await signUp();

    const created = await owner.media.albums.create({
      ...album(),
      published: false,
    });

    expect(created.publishedAt).toBeNull();

    const publicBefore = await anonymous.media.albums.list({ pageSize: 50 });
    expect(publicBefore.items.map((row) => row.id)).not.toContain(created.id);

    const drafts = await owner.media.albums.adminList({
      published: false,
      query: created.title,
    });

    expect(drafts.items.map((row) => row.id)).toContain(created.id);

    const published = await owner.media.albums.update({
      id: created.id,
      published: true,
    });

    expect(published.publishedAt).toBeInstanceOf(Date);

    const publicAfter = await anonymous.media.albums.list({ pageSize: 50 });
    expect(publicAfter.items.map((row) => row.id)).toContain(created.id);
  });

  it("refuses an album slug that is already taken", async () => {
    const owner = await signUp();
    const created = await owner.media.albums.create(album());

    await expect(
      owner.media.albums.create({
        ...album(),
        slug: created.slug ?? undefined,
      })
    ).rejects.toMatchObject({ code: "CONFLICT" });

    await expect(
      owner.media.albums.update({ id: created.id, title: "" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("adds photos and edits their metadata", async () => {
    const owner = await signUp();
    const created = await owner.media.albums.create(album());

    const first = await owner.media.albums.photos.create(photo(created.id, 1));

    const second = await owner.media.albums.photos.create({
      ...photo(created.id, 2),
      sortOrder: 1,
    });

    const loaded = await owner.media.albums.byId({ id: created.id });

    expect(loaded.photoCount).toBe(2);
    expect(loaded.photos.map((row) => row.id)).toStrictEqual([
      first.id,
      second.id,
    ]);

    await expect(
      owner.media.albums.photos.update({
        description: "改成说明",
        id: first.id,
        takenAt: "2026-01-02",
        title: "第一张",
      })
    ).resolves.toMatchObject({
      description: "改成说明",
      title: "第一张",
    });
  });

  it("reorders photos and exposes the order publicly", async () => {
    const owner = await signUp();
    const created = await owner.media.albums.create(album());

    const first = await owner.media.albums.photos.create({
      ...photo(created.id, 1),
      takenAt: "2026-01-02",
    });

    const second = await owner.media.albums.photos.create({
      ...photo(created.id, 2),
      sortOrder: 1,
    });

    const reordered = await owner.media.albums.photos.reorder({
      albumId: created.id,
      photoIds: [second.id, first.id],
    });

    expect(reordered.map((row) => row.id)).toStrictEqual([second.id, first.id]);

    const publicAlbum = await anonymous.media.albums.byRef({
      segment: created.slug ?? String(created.id),
    });

    expect(publicAlbum.photos.map((row) => row.id)).toStrictEqual([
      second.id,
      first.id,
    ]);
    expect(publicAlbum.photos[1]?.takenAt?.toISOString()).toBe(
      "2026-01-02T00:00:00.000Z"
    );
  });

  it("refuses a reorder that does not name every photo", async () => {
    const owner = await signUp();
    const created = await owner.media.albums.create(album());
    const first = await owner.media.albums.photos.create(photo(created.id, 1));

    await owner.media.albums.photos.create({
      ...photo(created.id, 2),
      sortOrder: 1,
    });

    await expect(
      owner.media.albums.photos.reorder({
        albumId: created.id,
        photoIds: [first.id],
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("removes a photo", async () => {
    const owner = await signUp();
    const created = await owner.media.albums.create(album());
    const first = await owner.media.albums.photos.create(photo(created.id, 1));

    await owner.media.albums.update({
      coverKey: first.imageKey,
      id: created.id,
    });

    await expect(
      owner.media.albums.photos.remove({ id: first.id })
    ).resolves.toMatchObject({ id: first.id });
    await expect(
      owner.media.albums.photos.remove({ id: first.id })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      owner.media.albums.byId({ id: created.id })
    ).resolves.toMatchObject({ coverKey: null });
  });

  it("uses the first photo as the cover when the album has none", async () => {
    const owner = await signUp();
    const created = await owner.media.albums.create(album());

    await owner.media.albums.photos.create({
      ...photo(created.id, 1),
      sortOrder: 0,
    });

    const listed = await anonymous.media.albums.list({ pageSize: 50 });
    const item = listed.items.find((row) => row.id === created.id);

    expect(item?.coverKey).toBe("albums/test/1.webp");

    const detail = await anonymous.media.albums.byRef({
      segment: created.slug ?? String(created.id),
    });

    expect(detail.coverKey).toBe("albums/test/1.webp");
  });

  it("deletes the album and its photos together", async () => {
    const owner = await signUp();
    const created = await owner.media.albums.create(album());

    await owner.media.albums.photos.create(photo(created.id, 1));

    await expect(
      owner.media.albums.remove({ id: created.id })
    ).resolves.toMatchObject({ id: created.id });

    const rows = await db
      .select({ id: albumPhotos.id })
      .from(albumPhotos)
      .where(eq(albumPhotos.albumId, created.id))
      .orderBy(desc(albumPhotos.createdAt));

    expect(rows).toStrictEqual([]);
  });

  it("answers NOT_FOUND for a missing album or photo", async () => {
    const owner = await signUp();

    await expect(
      owner.media.albums.byId({ id: 999_999 })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      owner.media.albums.photos.create(photo(999_999))
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      owner.media.albums.photos.update({
        id: "00000000-0000-4000-8000-000000000000",
        title: "missing",
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
