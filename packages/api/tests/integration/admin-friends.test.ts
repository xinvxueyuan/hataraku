import { describe, expect, it } from "vite-plus/test";

import { createClient, signUp } from "../support/api.ts";

const anonymous = createClient();
const outsider = await signUp({ adminEmails: "owner@example.com" });

type Client = ReturnType<typeof createClient>;

const MISSING_ID = "00000000-0000-4000-8000-000000000000";

const name = () => `Friend ${crypto.randomUUID().slice(0, 8)}`;

const friend = () => ({
  description: "一个测试友链",
  name: name(),
  published: true,
  tags: ["blog"],
  url: "https://example.com",
});

const PROTECTED_CALLS: readonly {
  call: (client: Client) => Promise<void>;
  name: string;
}[] = [
  {
    call: async (client) => {
      await client.content.friends.adminList();
    },
    name: "friends.adminList",
  },
  {
    call: async (client) => {
      await client.content.friends.byId({ id: MISSING_ID });
    },
    name: "friends.byId",
  },
  {
    call: async (client) => {
      await client.content.friends.create(friend());
    },
    name: "friends.create",
  },
  {
    call: async (client) => {
      await client.content.friends.update({ id: MISSING_ID, name: "changed" });
    },
    name: "friends.update",
  },
  {
    call: async (client) => {
      await client.content.friends.remove({ id: MISSING_ID });
    },
    name: "friends.remove",
  },
];

describe("content.friends admin write path", () => {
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

  it("creates a published friend that reaches the public shelf", async () => {
    const owner = await signUp();
    const input = friend();
    const created = await owner.content.friends.create(input);

    expect(created).toMatchObject({
      description: input.description,
      name: input.name,
      published: true,
      tags: input.tags,
      url: input.url,
    });
    expect(created.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u);

    const listed = await anonymous.content.friends.list();

    expect(listed.map((row) => row.id)).toContain(created.id);
  });

  it("keeps a draft hidden until it is published", async () => {
    const owner = await signUp();

    const created = await owner.content.friends.create({
      ...friend(),
      published: false,
    });

    const before = await anonymous.content.friends.list();
    expect(before.map((row) => row.id)).not.toContain(created.id);

    await owner.content.friends.update({ id: created.id, published: true });

    const after = await anonymous.content.friends.list();
    expect(after.map((row) => row.id)).toContain(created.id);
  });

  it("updates a friend and refuses a taken slug", async () => {
    const owner = await signUp();
    const created = await owner.content.friends.create(friend());

    await expect(
      owner.content.friends.update({
        id: created.id,
        name: "改名后的友链",
        tags: ["design", "blog"],
      })
    ).resolves.toMatchObject({
      name: "改名后的友链",
      tags: ["design", "blog"],
    });

    await expect(
      owner.content.friends.create({ ...friend(), slug: created.slug })
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("rejects a friend whose site address is not a URL", async () => {
    const owner = await signUp();

    await expect(
      owner.content.friends.create({ ...friend(), url: "not a url" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("removes a friend", async () => {
    const owner = await signUp();
    const created = await owner.content.friends.create(friend());

    await expect(
      owner.content.friends.remove({ id: created.id })
    ).resolves.toMatchObject({ id: created.id });
    await expect(
      owner.content.friends.remove({ id: created.id })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
