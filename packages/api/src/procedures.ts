import { ORPCError, os } from "@orpc/server";
import { eq } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

import type { Database } from "@hataraku/db";
import { userRoles } from "@hataraku/db/schema/authors";
import type { UserRole } from "@hataraku/db/schema/authors";

import type { Context } from "#src/context.ts";
import type { ApiScope } from "#src/tokens.ts";
import { hasScope } from "#src/tokens.ts";

/**
 * Reject NUL bytes anywhere in a procedure's input, in values or in object keys.
 *
 * PostgreSQL text cannot store 0x00: binding it aborts the statement, which surfaced as an
 * internal error for input the caller can fix. Checking the input on every procedure (reads,
 * writes, admin) turns that failure into BAD_REQUEST on every transport. The walk is iterative so
 * a deeply nested payload cannot exhaust the stack.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- the guard walks arbitrary input; runtime inspection is its job
const hasNulByte = (value: unknown): boolean => {
  const pending: unknown[] = [value];

  while (pending.length > 0) {
    const current = pending.pop();

    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- strings are the leaves that can carry NUL
    if (typeof current === "string") {
      if (current.includes("\u0000")) {
        return true;
      }

      continue;
    }

    if (Array.isArray(current)) {
      for (const item of current) {
        pending.push(item);
      }

      continue;
    }

    /* oxlint-disable anti-slop/no-runtime-typeof -- only arrays and objects have nested input to walk */
    if (
      current === null ||
      typeof current !== "object" ||
      current instanceof Date
    ) {
      continue;
    }
    /* oxlint-enable anti-slop/no-runtime-typeof */

    for (const [key, nested] of Object.entries(current)) {
      if (key.includes("\u0000")) {
        return true;
      }

      pending.push(nested);
    }
  }

  return false;
};

export const publicProcedure = os
  .$context<Context>()
  .use(async ({ next }, input) => {
    if (hasNulByte(input)) {
      throw new ORPCError("BAD_REQUEST", {
        message: "Input must not contain NUL bytes.",
      });
    }

    return await next();
  });

export const protectedProcedure = publicProcedure.use(
  async ({ context, next }) => {
    if (!context.session) {
      throw new ORPCError("UNAUTHORIZED");
    }

    return await next({ context: { session: context.session } });
  }
);

export interface ContentActor {
  role: UserRole;
  userId: string;
}

const resolveActor = async (
  db: Database,
  userId: string
): Promise<ContentActor> => {
  const [row] = await db
    .select({ role: userRoles.role })
    .from(userRoles)
    .where(eq(userRoles.userId, userId))
    .limit(1);

  return { role: row?.role ?? "reader", userId };
};

const requireWriter = (actor: ContentActor): ContentActor => {
  if (actor.role === "reader") {
    throw new ORPCError("FORBIDDEN", {
      message: "This account is not allowed to write.",
    });
  }

  return actor;
};

export const contentProcedure = protectedProcedure.use(
  async ({ context, next }) => {
    const actor = requireWriter(
      await resolveActor(context.db, context.session.user.id)
    );

    return await next({ context: { actor } });
  }
);

export const editorProcedure = contentProcedure.use(
  async ({ context, next }) => {
    if (context.actor.role === "author") {
      throw new ORPCError("FORBIDDEN");
    }

    return await next();
  }
);

export const adminProcedure = editorProcedure.use(async ({ context, next }) => {
  if (context.actor.role !== "admin") {
    throw new ORPCError("FORBIDDEN");
  }

  return await next();
});

/** Authors can access their own rows; editors and administrators can access every row. */
export const assertOwnership = (actor: ContentActor, ownerId: string): void => {
  if (actor.role === "author" && actor.userId !== ownerId) {
    throw new ORPCError("NOT_FOUND");
  }
};

export const ownershipFilter = (actor: ContentActor, column: AnyPgColumn) =>
  actor.role === "author" ? eq(column, actor.userId) : undefined;

export const writeProcedure = (scope: ApiScope) =>
  publicProcedure.use(async ({ context, next }) => {
    if (context.session) {
      const actor = requireWriter(
        await resolveActor(context.db, context.session.user.id)
      );

      return await next({ context: { actor } });
    }

    if (!context.apiToken) {
      throw new ORPCError("UNAUTHORIZED");
    }

    if (!hasScope(context.apiToken.scopes, scope)) {
      throw new ORPCError("FORBIDDEN", {
        message: `This token does not allow ${scope}.`,
      });
    }

    const actor = requireWriter(
      await resolveActor(context.db, context.apiToken.userId)
    );

    return await next({ context: { actor } });
  });
