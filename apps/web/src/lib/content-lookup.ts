import { ORPCError } from "@orpc/client";

interface MissingContent {
  readonly code: "BAD_REQUEST" | "NOT_FOUND";
}

/**
 * True when a detail read found no content for the segment it was given.
 *
 * A segment the procedure rejects as malformed (for example one carrying a NUL byte) is as missing
 * to the reader as an unknown slug, so both answer the not-found page instead of surfacing an error.
 * The only BAD_REQUEST a detail read can raise today is the base procedure's NUL-byte refusal; a
 * future validation failure with a different meaning needs its own code rather than this guard.
 */
export const isMissingContent = (error: unknown): error is MissingContent =>
  error instanceof ORPCError &&
  (error.code === "NOT_FOUND" || error.code === "BAD_REQUEST");
