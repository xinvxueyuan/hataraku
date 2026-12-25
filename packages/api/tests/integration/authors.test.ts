import { createRouterClient } from "@orpc/server";
import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vite-plus/test";

import { createAuth } from "@hataraku/auth";
import { user } from "@hataraku/db/schema/auth";
import { authorProfiles, userRoles } from "@hataraku/db/schema/authors";

import { appRouter } from "#src/index.ts";
import { resolveApiToken } from "#src/tokens.ts";

import { createClient, db } from "../support/api.ts";

const auth = createAuth({
  baseURL: "http://localhost",
  db,
  secret: "test-secret-that-is-at-least-32-characters",
});

const account = async (role: "reader" | "author" | "editor" | "admin") => {
  const email = `${crypto.randomUUID()}@example.com`;

  const { headers } = await auth.api.signUpEmail({
    body: { email, name: role, password: "correct-horse-battery" },
    returnHeaders: true,
  });

  const cookie = headers
    .getSetCookie()
    .map((header) => header.split(";")[0])
    .join("; ");

  const session = await auth.api.getSession({
    headers: new Headers({ cookie }),
  });

  if (session === null) {
    throw new Error("Missing test session");
  }

  await db
    .update(userRoles)
    .set({ role })
    .where(eq(userRoles.userId, session.user.id));

  if (role !== "reader") {
    await db.insert(authorProfiles).values({
      displayName: role,
      slug: `author-${crypto.randomUUID()}`,
      userId: session.user.id,
    });
  }

  return { client: createClient(session), cookie, email, session };
};

const draft = () => ({
  bodyMd: "Body",
  status: "published" as const,
  title: `Post ${crypto.randomUUID()}`,
});

describe("multi-author access", () => {
  it("restricts taxonomy management and clears removed post references", async () => {
    const [author, editor] = await Promise.all([
      account("author"),
      account("editor"),
    ]);

    const slug = `taxonomy-${crypto.randomUUID()}`;

    const input = {
      description: null,
      kind: "category" as const,
      name: slug,
      slug,
    };

    await expect(author.client.taxonomy.save(input)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(createClient().taxonomy.save(input)).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });

    const category = await editor.client.taxonomy.save(input);
    await expect(editor.client.taxonomy.save(input)).rejects.toMatchObject({
      code: "CONFLICT",
    });
    const tag = await editor.client.taxonomy.save({ ...input, kind: "tag" });

    const post = await author.client.posts.create({
      ...draft(),
      categorySlug: slug,
      tagSlugs: [slug],
    });

    await expect(
      author.client.taxonomy.remove({ id: category.id, kind: "category" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await editor.client.taxonomy.remove({ id: category.id, kind: "category" });
    await editor.client.taxonomy.remove({ id: tag.id, kind: "tag" });

    const result = await createClient().posts.byRef({
      segment: String(post.id),
    });

    expect(result).toMatchObject({ categorySlug: null, tags: [] });
  });

  it("rejects anonymous readers and accounts without writing access", async () => {
    const reader = await account("reader");
    await expect(createClient().posts.create(draft())).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(reader.client.posts.create(draft())).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(
      reader.client.apiTokens.create({ name: "no", scopes: ["posts:write"] })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("scopes authors while allowing editors to manage content", async () => {
    const [a, b, editor] = await Promise.all([
      account("author"),
      account("author"),
      account("editor"),
    ]);

    const first = await a.client.posts.create(draft());
    const second = await b.client.posts.create(draft());
    await expect(
      a.client.posts.update({ id: second.id, title: "stolen" })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(b.client.posts.remove({ id: first.id })).rejects.toMatchObject(
      { code: "NOT_FOUND" }
    );
    await expect(a.client.posts.adminList({})).resolves.toMatchObject({
      items: [{ id: first.id }],
      total: 1,
    });
    await expect(
      editor.client.posts.update({ id: first.id, title: "Edited" })
    ).resolves.toMatchObject({ title: "Edited" });
    await expect(
      editor.client.authors.setRole({
        role: "admin",
        userId: a.session.user.id,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("publishes ordered coauthor bylines", async () => {
    const [a, b, admin] = await Promise.all([
      account("author"),
      account("author"),
      account("admin"),
    ]);

    const first = await a.client.posts.create(draft());
    await expect(
      admin.client.posts.update({
        authorIds: [a.session.user.id, b.session.user.id],
        id: first.id,
      })
    ).resolves.toMatchObject({
      authorIds: [a.session.user.id, b.session.user.id],
    });

    const publicPost = await createClient().posts.byRef({
      segment: String(first.id),
    });

    expect(publicPost.authors.map((author) => author.userId)).toStrictEqual([
      a.session.user.id,
      b.session.user.id,
    ]);
  });

  it("lets editors list inactive authors for assignment cleanup", async () => {
    const [author, editor, admin] = await Promise.all([
      account("author"),
      account("editor"),
      account("admin"),
    ]);

    await admin.client.authors.setRole({
      role: "reader",
      userId: author.session.user.id,
    });

    await expect(createClient().authors.editorList()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(author.client.authors.editorList()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    const list = await editor.client.authors.editorList();

    expect(list).toContainEqual({
      displayName: "author",
      status: "inactive",
      userId: author.session.user.id,
    });
    expect(list).toContainEqual({
      displayName: "editor",
      status: "active",
      userId: editor.session.user.id,
    });
  });

  it("scopes tokens to their owner and applies role changes immediately", async () => {
    const [a, b, admin] = await Promise.all([
      account("author"),
      account("author"),
      account("admin"),
    ]);

    const first = await a.client.posts.create(draft());
    const second = await b.client.posts.create(draft());

    const token = await a.client.apiTokens.create({
      name: "author token",
      scopes: ["posts:write"],
    });

    const principal = await resolveApiToken(db, `Bearer ${token.token}`);

    const tokenClient = createRouterClient(appRouter, {
      context: { apiToken: principal, db, session: null },
    });

    await expect(
      tokenClient.posts.update({ id: second.id, title: "stolen" })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      tokenClient.posts.update({ id: first.id, title: "Token edit" })
    ).resolves.toMatchObject({ title: "Token edit" });
    await admin.client.authors.setRole({
      role: "reader",
      userId: a.session.user.id,
    });
    await expect(
      tokenClient.posts.update({ id: first.id, title: "After demotion" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("requires verified email to accept an invitation", async () => {
    const [admin, reader] = await Promise.all([
      account("admin"),
      account("reader"),
    ]);

    const sendAuthorInvitation = vi
      .fn<(email: string) => Promise<void>>()
      .mockResolvedValue();

    const inviting = createRouterClient(appRouter, {
      context: {
        db,
        sendAuthorInvitation,
        session: admin.session,
      },
    });

    await inviting.authors.invite({ email: reader.email });
    expect(sendAuthorInvitation).toHaveBeenCalledExactlyOnceWith(reader.email);
    await expect(reader.client.authors.acceptInvite()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await db
      .update(user)
      .set({ emailVerified: true })
      .where(eq(user.id, reader.session.user.id));

    const verified = await auth.api.getSession({
      headers: new Headers({ cookie: reader.cookie }),
    });

    await expect(
      createClient(verified).authors.acceptInvite()
    ).resolves.toStrictEqual({ ok: true });
    await expect(createClient(verified).authors.me()).resolves.toMatchObject({
      invited: false,
      role: "author",
    });
  });
});
