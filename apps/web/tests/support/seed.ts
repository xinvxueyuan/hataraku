import type { Database } from "@hataraku/db";
import { albumPhotos, albums } from "@hataraku/db/schema/media";

/**
 * One album with two local images, so the browser tests can exercise the gallery and its modal
 * viewer without depending on R2 or the public internet.
 */
export const seedGallery = async (db: Database): Promise<void> => {
  const [album] = await db
    .insert(albums)
    .values({
      date: "2026-01-01",
      description: "浏览器画廊测试相册",
      published: true,
      publishedAt: new Date("2026-01-01T00:00:00Z"),
      slug: "e2e-album",
      title: "E2E 相册",
    })
    .returning();

  if (album === undefined) {
    throw new Error("The e2e album fixture returned no row");
  }

  await db.insert(albumPhotos).values([
    {
      albumId: album.id,
      description: "第一张照片的说明",
      height: 192,
      imageKey: "/icons/icon-192.png",
      sortOrder: 0,
      takenAt: new Date("2026-01-01T10:00:00Z"),
      title: "第一张",
      width: 192,
    },
    {
      albumId: album.id,
      height: 512,
      imageKey: "/icons/icon-512.png",
      sortOrder: 1,
      takenAt: new Date("2026-01-02T10:00:00Z"),
      title: "第二张",
      width: 512,
    },
  ]);
};
