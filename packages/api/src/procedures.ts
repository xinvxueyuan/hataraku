import { ORPCError, os } from "@orpc/server";

import { createEmailAllowlist } from "@hataraku/auth";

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

/**
 * Writing is for the site owner.
 *
 * `ADMIN_EMAILS` names them. Unset means the deployment is single-user, which is how sign-up already
 * behaves, so any signed-in account may write; with an allowlist configured, only those addresses
 * pass. The session is checked first, so an anonymous caller gets UNAUTHORIZED rather than a hint
 * that a body was rejected.
 */
export const adminProcedure = protectedProcedure.use(
  async ({ context, next }) => {
    const isAllowedEmail = createEmailAllowlist(context.adminEmails);

    if (
      isAllowedEmail !== undefined &&
      !isAllowedEmail(context.session.user.email)
    ) {
      throw new ORPCError("FORBIDDEN", {
        message: "This account is not allowed to write.",
      });
    }

    return await next();
  }
);

/**
 * A write authorized either by an admin session or by a scoped API token.
 *
 * A token is a distinct principal: a missing or revoked token is UNAUTHORIZED, while a valid token
 * that lacks the required scope is FORBIDDEN. A session keeps the same ADMIN_EMAILS rule as every
 * other admin procedure.
 */
export const writeProcedure = (scope: ApiScope) =>
  publicProcedure.use(async ({ context, next }) => {
    if (context.session) {
      const isAllowedEmail = createEmailAllowlist(context.adminEmails);

      if (
        isAllowedEmail !== undefined &&
        !isAllowedEmail(context.session.user.email)
      ) {
        throw new ORPCError("FORBIDDEN", {
          message: "This account is not allowed to write.",
        });
      }

      return await next({ context: { session: context.session } });
    }

    if (!context.apiToken) {
      throw new ORPCError("UNAUTHORIZED");
    }

    if (!hasScope(context.apiToken.scopes, scope)) {
      throw new ORPCError("FORBIDDEN", {
        message: `This token does not allow ${scope}.`,
      });
    }

    return await next();
  });
