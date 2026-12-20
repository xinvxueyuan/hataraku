import { describe, expect, it } from "vite-plus/test";

import { createClient, signUp } from "../support/api.ts";

const anonymous = createClient();
const outsider = await signUp({ adminEmails: "owner@example.com" });

type Client = ReturnType<typeof createClient>;

const MISSING_ID = "00000000-0000-4000-8000-000000000000";

const name = () => `Device ${crypto.randomUUID().slice(0, 8)}`;

const device = () => ({
  brand: "Apple",
  category: "gear",
  description: "一台测试机器",
  name: name(),
  published: true,
  specs: { CPU: "M4 Pro", 内存: "36 GB" },
  status: "active",
  tags: ["laptop"],
});

const PROTECTED_CALLS: readonly {
  call: (client: Client) => Promise<void>;
  name: string;
}[] = [
  {
    call: async (client) => {
      await client.media.devices.adminList();
    },
    name: "devices.adminList",
  },
  {
    call: async (client) => {
      await client.media.devices.byId({ id: MISSING_ID });
    },
    name: "devices.byId",
  },
  {
    call: async (client) => {
      await client.media.devices.create(device());
    },
    name: "devices.create",
  },
  {
    call: async (client) => {
      await client.media.devices.update({ id: MISSING_ID, name: "changed" });
    },
    name: "devices.update",
  },
  {
    call: async (client) => {
      await client.media.devices.remove({ id: MISSING_ID });
    },
    name: "devices.remove",
  },
];

describe("media.devices admin write path", () => {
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

  it("creates a published device that reaches the public shelf", async () => {
    const owner = await signUp();
    const input = device();
    const created = await owner.media.devices.create(input);

    expect(created).toMatchObject({
      brand: input.brand,
      category: input.category,
      description: input.description,
      name: input.name,
      published: true,
      specs: input.specs,
      status: "active",
      tags: input.tags,
    });
    expect(created.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u);

    const listed = await anonymous.media.devices.list({ pageSize: 100 });

    expect(listed.items.map((row) => row.id)).toContain(created.id);
  });

  it("keeps a draft hidden until it is published", async () => {
    const owner = await signUp();

    const created = await owner.media.devices.create({
      ...device(),
      published: false,
    });

    const before = await anonymous.media.devices.list({ pageSize: 100 });
    expect(before.items.map((row) => row.id)).not.toContain(created.id);

    await owner.media.devices.update({ id: created.id, published: true });

    const after = await anonymous.media.devices.list({ pageSize: 100 });
    expect(after.items.map((row) => row.id)).toContain(created.id);
  });

  it("updates a device and refuses a taken slug", async () => {
    const owner = await signUp();
    const created = await owner.media.devices.create(device());

    await expect(
      owner.media.devices.update({
        id: created.id,
        name: "改名后的机器",
        specs: { CPU: "M5" },
        status: "archived",
      })
    ).resolves.toMatchObject({
      name: "改名后的机器",
      specs: { CPU: "M5" },
      status: "archived",
    });

    await expect(
      owner.media.devices.create({ ...device(), slug: created.slug })
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("removes a device", async () => {
    const owner = await signUp();
    const created = await owner.media.devices.create(device());

    await expect(
      owner.media.devices.remove({ id: created.id })
    ).resolves.toMatchObject({ id: created.id });
    await expect(
      owner.media.devices.remove({ id: created.id })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("refuses a NUL byte in a spec key with BAD_REQUEST", async () => {
    const owner = await signUp();

    await expect(
      owner.media.devices.create({
        ...device(),
        specs: { "CPU\u0000": "M4" },
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
