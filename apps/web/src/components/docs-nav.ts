/**
 * Ordering and grouping for the docs navigation.
 *
 * This module is deliberately free of `"use client"`: the server pages build the index and the
 * prev/next chain from it, while the sidebar is a client component. Keeping the two consumers on
 * one implementation is what stops the sidebar order and the pagination order from drifting.
 */
export interface DocLink {
  description?: string;
  order: number;
  section?: string;
  slug: string;
  title: string;
  updatedAt?: string;
}

const DEFAULT_SECTION = "入门";

/** A blank section is the same as an omitted one; grouping, breadcrumbs and JSON-LD share this. */
export const docSectionOf = (
  doc: Pick<DocLink, "section">
): string | undefined => {
  const section = doc.section?.trim();

  return section === undefined || section === "" ? undefined : section;
};

/** Anchor id for a docs index section; whitespace would break an HTML id and fragment target. */
export const docSectionAnchor = (section: string): string => {
  const slug = section.trim().replaceAll(/\s+/gu, "-");

  return `docs-section-${slug === "" ? DEFAULT_SECTION : slug}`;
};

const ordered = (docs: readonly DocLink[]): DocLink[] =>
  docs.toSorted(
    (left, right) =>
      left.order - right.order || left.slug.localeCompare(right.slug)
  );

export const orderedDocs = (docs: readonly DocLink[]): DocLink[] =>
  ordered(docs);

export const docsBySection = (
  docs: readonly DocLink[]
): [string, DocLink[]][] => {
  const groups = new Map<string, DocLink[]>();

  for (const doc of ordered(docs)) {
    const section = docSectionOf(doc) ?? DEFAULT_SECTION;
    const items = groups.get(section) ?? [];
    items.push(doc);
    groups.set(section, items);
  }

  return [...groups.entries()];
};
