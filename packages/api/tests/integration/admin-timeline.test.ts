import { describe, expect, it } from "vite-plus/test";

import { createClient, signUp } from "../support/api.ts";

const anonymous = createClient();
const outsider = await signUp({ adminEmails: "owner@example.com" });

type Client = ReturnType<typeof createClient>;

const MISSING_ID = "00000000-0000-4000-8000-000000000000";

const title = () => `Timeline ${crypto.randomUUID().slice(0, 8)}`;

const entry = () => ({
  category: "milestone",
  date: "2026-12-01",
  description: "一条时间线记录",
  highlight: true,
  published: true,
  title: title(),
});

const PROTECTED_CALLS: readonly {
  call: (client: Client) => Promise<void>;
  name: string;
}[] = [
  {
    call: async (client) => {
      await client.media.timeline.adminList();
    },
    name: "timeline.adminList",
  },
  {
    call: async (client) => {
      await client.media.timeline.byId({ id: MISSING_ID });
    },
    name: "timeline.byId",
  },
  {
    call: async (client) => {
      await client.media.timeline.create(entry());
    },
    name: "timeline.create",
  },
  {
    call: async (client) => {
      await client.media.timeline.update({ id: MISSING_ID, title: "changed" });
    },
    name: "timeline.update",
  },
  {
    call: async (client) => {
      await client.media.timeline.remove({ id: MISSING_ID });
    },
    name: "timeline.remove",
  },
];

describe("media.timeline admin write path", () => {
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

  it("creates a published entry that reaches the public timeline", async () => {
    const owner = await signUp();
    const input = entry();
    const created = await owner.media.timeline.create(input);

    expect(created).toMatchObject({
      category: input.category,
      date: input.date,
      description: input.description,
      highlight: true,
      published: true,
      title: input.title,
    });
    expect(created.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u);

    const listed = await anonymous.media.timeline.list({
      pageSize: 100,
    });

    expect(listed.items.map((row) => row.id)).toContain(created.id);
  });

  it("keeps a draft hidden until it is published", async () => {
    const owner = await signUp();

    const created = await owner.media.timeline.create({
      ...entry(),
      published: false,
    });

    const before = await anonymous.media.timeline.list({ pageSize: 100 });
    expect(before.items.map((row) => row.id)).not.toContain(created.id);

    await owner.media.timeline.update({
      id: created.id,
      published: true,
    });

    const after = await anonymous.media.timeline.list({ pageSize: 100 });
    expect(after.items.map((row) => row.id)).toContain(created.id);
  });

  it("updates a timeline entry and refuses a taken slug", async () => {
    const owner = await signUp();
    const created = await owner.media.timeline.create(entry());

    await expect(
      owner.media.timeline.update({
        category: "life",
        id: created.id,
        title: "改名后的节点",
      })
    ).resolves.toMatchObject({
      category: "life",
      title: "改名后的节点",
    });

    await expect(
      owner.media.timeline.create({
        ...entry(),
        slug: created.slug,
      })
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("removes a timeline entry", async () => {
    const owner = await signUp();
    const created = await owner.media.timeline.create(entry());

    await expect(
      owner.media.timeline.remove({ id: created.id })
    ).resolves.toMatchObject({ id: created.id });
    await expect(
      owner.media.timeline.remove({ id: created.id })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
