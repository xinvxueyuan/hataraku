import { describe, expect, it } from "vite-plus/test";

import { createClient, signUp } from "../support/api.ts";

const anonymous = createClient();
const outsider = await signUp({ adminEmails: "owner@example.com" });

type Client = ReturnType<typeof createClient>;

const MISSING_ID = "00000000-0000-4000-8000-000000000000";

const name = () => `Tool ${crypto.randomUUID().slice(0, 8)}`;

const tool = () => ({
  category: "editor",
  description: "一个测试工具",
  featured: true,
  name: name(),
  published: true,
  tags: ["cli"],
});

const PROTECTED_CALLS: readonly {
  call: (client: Client) => Promise<void>;
  name: string;
}[] = [
  {
    call: async (client) => {
      await client.content.tools.adminList();
    },
    name: "tools.adminList",
  },
  {
    call: async (client) => {
      await client.content.tools.byId({ id: MISSING_ID });
    },
    name: "tools.byId",
  },
  {
    call: async (client) => {
      await client.content.tools.create(tool());
    },
    name: "tools.create",
  },
  {
    call: async (client) => {
      await client.content.tools.update({ id: MISSING_ID, name: "changed" });
    },
    name: "tools.update",
  },
  {
    call: async (client) => {
      await client.content.tools.remove({ id: MISSING_ID });
    },
    name: "tools.remove",
  },
];

describe("content.tools admin write path", () => {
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

  it("creates a published tool that reaches the public shelf", async () => {
    const owner = await signUp();
    const input = tool();
    const created = await owner.content.tools.create(input);

    expect(created).toMatchObject({
      category: input.category,
      description: input.description,
      featured: true,
      name: input.name,
      published: true,
      tags: input.tags,
    });
    expect(created.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u);

    const listed = await anonymous.content.tools.list({ pageSize: 100 });

    expect(listed.items.map((row) => row.id)).toContain(created.id);
  });

  it("keeps a draft hidden until it is published", async () => {
    const owner = await signUp();

    const created = await owner.content.tools.create({
      ...tool(),
      published: false,
    });

    const before = await anonymous.content.tools.list({ pageSize: 100 });
    expect(before.items.map((row) => row.id)).not.toContain(created.id);

    await owner.content.tools.update({ id: created.id, published: true });

    const after = await anonymous.content.tools.list({ pageSize: 100 });
    expect(after.items.map((row) => row.id)).toContain(created.id);
  });

  it("updates a tool and refuses a taken slug", async () => {
    const owner = await signUp();
    const created = await owner.content.tools.create(tool());

    await expect(
      owner.content.tools.update({
        category: "terminal",
        id: created.id,
        name: "改名后的工具",
      })
    ).resolves.toMatchObject({
      category: "terminal",
      name: "改名后的工具",
    });

    await expect(
      owner.content.tools.create({ ...tool(), slug: created.slug })
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("removes a tool", async () => {
    const owner = await signUp();
    const created = await owner.content.tools.create(tool());

    await expect(
      owner.content.tools.remove({ id: created.id })
    ).resolves.toMatchObject({ id: created.id });
    await expect(
      owner.content.tools.remove({ id: created.id })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
