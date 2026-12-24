import "server-only";
import { ORPCError } from "@orpc/client";
import { notFound } from "next/navigation";
import { cache } from "react";

import { serverCall } from "#src/server/query.ts";

export const loadAuthor = cache(async (slug: string) => {
  try {
    return await serverCall.authors.bySlug({ slug });
  } catch (error) {
    if (
      error instanceof ORPCError &&
      (error.code === "NOT_FOUND" || error.code === "BAD_REQUEST")
    ) {
      notFound();
    }

    throw error;
  }
});
