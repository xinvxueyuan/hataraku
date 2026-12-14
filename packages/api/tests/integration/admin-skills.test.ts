import { describe, expect, it } from "vite-plus/test";

import { createClient, signUp } from "../support/api.ts";

const anonymous = createClient();
const outsider = await signUp({ adminEmails: "owner@example.com" });

type Client = ReturnType<typeof createClient>;

const MISSING_ID = "00000000-0000-4000-8000-000000000000";

const name = () => `Skill ${crypto.randomUUID().slice(0, 8)}`;

const skill = () => ({
  category: "backend",
  description: "一项测试技能",
  level: 80,
  levelLabel: "熟练",
  name: name(),
});

const PROTECTED_CALLS: readonly {
  call: (client: Client) => Promise<void>;
  name: string;
}[] = [
  {
    call: async (client) => {
      await client.content.skills.adminList();
    },
    name: "skills.adminList",
  },
  {
    call: async (client) => {
      await client.content.skills.byId({ id: MISSING_ID });
    },
    name: "skills.byId",
  },
  {
    call: async (client) => {
      await client.content.skills.create(skill());
    },
    name: "skills.create",
  },
  {
    call: async (client) => {
      await client.content.skills.update({ id: MISSING_ID, name: "changed" });
    },
    name: "skills.update",
  },
  {
    call: async (client) => {
      await client.content.skills.remove({ id: MISSING_ID });
    },
    name: "skills.remove",
  },
];

describe("content.skills admin write path", () => {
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

  it("creates a skill that reaches the public shelf", async () => {
    const owner = await signUp();
    const input = skill();
    const created = await owner.content.skills.create(input);

    expect(created).toMatchObject({
      category: input.category,
      description: input.description,
      level: input.level,
      levelLabel: input.levelLabel,
      name: input.name,
    });
    expect(created.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u);

    const listed = await anonymous.content.skills.list();

    expect(listed.map((row) => row.id)).toContain(created.id);
  });

  it("updates a skill and refuses a taken slug", async () => {
    const owner = await signUp();
    const created = await owner.content.skills.create(skill());

    await expect(
      owner.content.skills.update({
        category: "database",
        id: created.id,
        level: 95,
        levelLabel: "专家",
        name: "改名后的技能",
      })
    ).resolves.toMatchObject({
      category: "database",
      level: 95,
      levelLabel: "专家",
      name: "改名后的技能",
    });

    await expect(
      owner.content.skills.create({ ...skill(), slug: created.slug })
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("rejects a level outside the 0–100 range", async () => {
    const owner = await signUp();

    await expect(
      owner.content.skills.create({ ...skill(), level: 101 })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("removes a skill", async () => {
    const owner = await signUp();
    const created = await owner.content.skills.create(skill());

    await expect(
      owner.content.skills.remove({ id: created.id })
    ).resolves.toMatchObject({ id: created.id });
    await expect(
      owner.content.skills.remove({ id: created.id })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
