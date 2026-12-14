import { describe, expect, it } from "vite-plus/test";

import { createClient, signUp } from "../support/api.ts";

const anonymous = createClient();
const outsider = await signUp({ adminEmails: "owner@example.com" });

type Client = ReturnType<typeof createClient>;

const MISSING_ID = "00000000-0000-4000-8000-000000000000";

const marker = () => `Diary ${crypto.randomUUID().slice(0, 8)}`;

const entry = () => {
  const value = marker();

  return {
    content: value,
    date: "2026-12-01",
    location: "杭州",
    mood: "平静",
    published: true,
    tags: ["life"],
    title: value,
    weather: "晴",
  };
};

const PROTECTED_CALLS: readonly {
  call: (client: Client) => Promise<void>;
  name: string;
}[] = [
  {
    call: async (client) => {
      await client.media.diary.adminList();
    },
    name: "diary.adminList",
  },
  {
    call: async (client) => {
      await client.media.diary.byId({ id: MISSING_ID });
    },
    name: "diary.byId",
  },
  {
    call: async (client) => {
      await client.media.diary.create(entry());
    },
    name: "diary.create",
  },
  {
    call: async (client) => {
      await client.media.diary.update({ content: "changed", id: MISSING_ID });
    },
    name: "diary.update",
  },
  {
    call: async (client) => {
      await client.media.diary.remove({ id: MISSING_ID });
    },
    name: "diary.remove",
  },
];

describe("media.diary admin write path", () => {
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

  it("creates a published entry that reaches the public diary", async () => {
    const owner = await signUp();
    const input = entry();
    const created = await owner.media.diary.create(input);

    expect(created).toMatchObject({
      content: input.content,
      date: input.date,
      location: input.location,
      mood: input.mood,
      published: true,
      tags: input.tags,
      title: input.title,
      weather: input.weather,
    });
    expect(created.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u);

    const listed = await anonymous.media.diary.list({ pageSize: 100 });

    expect(listed.items.map((row) => row.id)).toContain(created.id);
  });

  it("keeps a draft hidden until it is published", async () => {
    const owner = await signUp();

    const created = await owner.media.diary.create({
      ...entry(),
      published: false,
    });

    const before = await anonymous.media.diary.list({ pageSize: 100 });
    expect(before.items.map((row) => row.id)).not.toContain(created.id);

    await owner.media.diary.update({ id: created.id, published: true });

    const after = await anonymous.media.diary.list({ pageSize: 100 });
    expect(after.items.map((row) => row.id)).toContain(created.id);
  });

  it("reads a published entry by slug and hides drafts", async () => {
    const owner = await signUp();
    const published = await owner.media.diary.create(entry());

    const draft = await owner.media.diary.create({
      ...entry(),
      published: false,
    });

    await expect(
      anonymous.media.diary.bySlug({ slug: published.slug })
    ).resolves.toMatchObject({ id: published.id });

    await expect(
      anonymous.media.diary.bySlug({ slug: draft.slug })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("updates an entry and refuses a taken slug", async () => {
    const owner = await signUp();
    const created = await owner.media.diary.create(entry());

    await expect(
      owner.media.diary.update({
        content: "改过的正文",
        id: created.id,
        mood: "开心",
      })
    ).resolves.toMatchObject({
      content: "改过的正文",
      mood: "开心",
    });

    await expect(
      owner.media.diary.create({ ...entry(), slug: created.slug })
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("removes an entry", async () => {
    const owner = await signUp();
    const created = await owner.media.diary.create(entry());

    await expect(
      owner.media.diary.remove({ id: created.id })
    ).resolves.toMatchObject({ id: created.id });
    await expect(
      owner.media.diary.remove({ id: created.id })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
