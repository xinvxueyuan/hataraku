import type { Route } from "next";

/**
 * The public address of a CMS item.
 *
 * A slug is the address only when the author set one; otherwise the numeric id is the address. Both
 * routes resolve with the same rule, so a link and its page cannot disagree about which segment an
 * item lives at. Keep every module link behind this function: a second template elsewhere is how
 * one surface starts pointing at an old address.
 */
export interface ContentRef {
  id: number;
  slug: string | null;
  slugOnly: boolean;
}

export type ContentBase = "/albums" | "/blog";

export const contentSegment = (item: ContentRef): string =>
  item.slug === null || item.slug.trim() === ""
    ? String(item.id)
    : item.slug.trim();

export const contentPath = (
  base: ContentBase,
  item: ContentRef
): `${ContentBase}/${string}` => `${base}/${contentSegment(item)}`;

/**
 * The micro-tag feed address.
 *
 * `encodeURIComponent` makes any tag a single URL segment, so it always matches the dynamic route;
 * the runtime guard records that invariant for the typed-route checker.
 */
const NOTES_TAG_ROUTE = /^\/notes\/tag\/[^/]+$/u;

const isNotesTagRoute = (value: string): value is Route =>
  NOTES_TAG_ROUTE.test(value);

export const notesTagPath = (tag: string): Route => {
  const path = `/notes/tag/${encodeURIComponent(tag)}`;

  if (!isNotesTagRoute(path)) {
    throw new Error("A tag must encode to a single URL segment.");
  }

  return path;
};
