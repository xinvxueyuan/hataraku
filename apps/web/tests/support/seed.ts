import { createAuth } from "@hataraku/auth";
import type { Database } from "@hataraku/db";
import { authorProfiles } from "@hataraku/db/schema/authors";
import { albumPhotos, albums } from "@hataraku/db/schema/media";

import { E2E_OWNER_EMAIL, E2E_OWNER_PASSWORD } from "./owner.ts";

/**
 * One album with two local images, so the browser tests can exercise the gallery and its modal
 * viewer without depending on R2 or the public internet.
 */
export const seedGallery = async (db: Database): Promise<void> => {
  const auth = createAuth({
    baseURL: "http://localhost",
    db,
    secret: "test-secret-that-is-at-least-32-characters",
  });

  const { user } = await auth.api.signUpEmail({
    body: {
      email: E2E_OWNER_EMAIL,
      name: "E2E Owner",
      password: E2E_OWNER_PASSWORD,
    },
  });

  await db.$client`update user_roles set role = 'admin' where user_id = ${user.id}`;
  await db
    .insert(authorProfiles)
    .values({ displayName: user.name, slug: "e2e-owner", userId: user.id });

  const [album] = await db
    .insert(albums)
    .values({
      authorId: user.id,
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
