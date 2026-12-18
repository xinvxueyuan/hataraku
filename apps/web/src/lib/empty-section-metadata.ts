import type { Metadata } from "next";

/**
 * Marks a list page noindex while its collection is empty.
 *
 * A failed count leaves the metadata untouched: a transient read failure must not break metadata
 * generation or claim the page is empty.
 */
export const withEmptySectionRobots = async (
  metadata: Metadata,
  readCount: () => Promise<number>
): Promise<Metadata> => {
  try {
    return (await readCount()) === 0
      ? { ...metadata, robots: { follow: true, index: false } }
      : metadata;
  } catch {
    return metadata;
  }
};
