import { createRouterClient } from "@orpc/server";
import { eq } from "drizzle-orm";
import { afterAll } from "vite-plus/test";

import { createAuth } from "@hataraku/auth";
import { user } from "@hataraku/db/schema/auth";
import { authorProfiles, userRoles } from "@hataraku/db/schema/authors";
import type { UserRole } from "@hataraku/db/schema/authors";
import { createTestDatabase } from "@hataraku/db/testing";

import { appRouter } from "#src/index.ts";
import type { Context } from "#src/index.ts";

// Each test file has a database of its own, so files run in parallel and share no rows.
const { db, remove } = await createTestDatabase();

/** Shared with the fixture seeder, so a test file seeds the same database its client reads. */
export { db };

afterAll(remove, 30_000);

const FIXTURE_USER_ID = "fixture-owner";

await db.insert(user).values({
  email: "fixture@example.com",
  id: FIXTURE_USER_ID,
  name: "Fixture author",
});

await db.insert(userRoles).values({ role: "admin", userId: FIXTURE_USER_ID });

await db.insert(authorProfiles).values({
  displayName: "Fixture author",
  slug: "fixture-author",
  userId: FIXTURE_USER_ID,
});

const auth = createAuth({
  baseURL: "http://localhost",
  db,
  secret: "test-secret-that-is-at-least-32-characters",
});

/** Calls procedures through their middleware using the supplied session. */
export const createClient = (session: Context["session"] = null) =>
  createRouterClient(appRouter, { context: { db, session } });

/** Signs up a test account and assigns its requested role. */
export const signUp = async (
  options: { role?: UserRole; email?: string } = {}
) => {
  const { headers } = await auth.api.signUpEmail({
    body: {
      email: options.email ?? `${crypto.randomUUID()}@example.com`,
      name: "Test User",
      password: "correct-horse-battery",
    },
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
    throw new Error("The test account has no session.");
  }

  const role = options.role ?? "admin";

  if (role !== "reader") {
    await db
      .update(userRoles)
      .set({ role })
      .where(eq(userRoles.userId, session.user.id));
    await db.insert(authorProfiles).values({
      displayName: session.user.name,
      slug: `test-${crypto.randomUUID()}`,
      userId: session.user.id,
    });
  }

  return createClient(session);
};
