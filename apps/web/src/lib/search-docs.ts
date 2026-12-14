/**
 * A small, deterministic search over the repository docs.
 *
 * The docs live in Markdown at build time, not in the database, so they do not travel through the
 * Orama index used for articles. This matcher keeps the same promise for the docs page: a title hit
 * outranks a description hit, which outranks a body hit, and the snippet points at the match.
 */
export interface SearchableDoc {
  body: string;
  description?: string;
  slug: string;
  title: string;
}

export interface DocSearchHit {
  description?: string;
  score: number;
  slug: string;
  snippet?: string;
  title: string;
}

const compact = (text: string): string =>
  text
    .replaceAll(/```[\s\S]*?```/gu, " ")
    // Inline code often carries the noun the sentence is about (`assetUrl`, `ImageGallery`);
    // dropping it would leave a hole in the snippet. Keep the text, drop the backticks.
    .replaceAll(/`(?<code>[^`]*)`/gu, "$<code>")
    // A window can cut through a span, leaving one unmatched backtick.
    .replaceAll("`", "")
    .replaceAll(/!\[[^\]]*\]\([^)]*\)/gu, " ")
    .replaceAll(/\[(?<label>[^\]]*)\]\([^)]*\)/gu, "$<label>")
    .replaceAll(/^\s{0,3}(?:#{1,6}|>|[-*+]|\d+\.)\s+/gmu, "")
    .replaceAll(/[*_|]/gu, " ")
    .replaceAll(/\s+/gu, " ")
    .trim();

const SNIPPET_BREAK = /[。！？；：，、\s.!?;:,]/u;

/** Ends a truncated fragment at a natural break instead of the middle of a word. */
const trimToBreak = (text: string): string => {
  for (let index = text.length - 1; index >= 0; index -= 1) {
    if (SNIPPET_BREAK.test(text[index] ?? "")) {
      return text.slice(0, index + 1).trimEnd();
    }
  }

  return text;
};

const snippetAround = (
  body: string,
  index: number,
  queryLength: number
): string => {
  const start = Math.max(0, index - 40);
  const end = Math.min(body.length, index + queryLength + 90);
  const text = compact(body.slice(start, end));
  const truncated = end < body.length;
  const tail = truncated ? trimToBreak(text) : text;

  return `${start > 0 ? "…" : ""}${tail}${truncated ? "…" : ""}`;
};

export const searchDocs = (
  docs: readonly SearchableDoc[],
  query: string,
  limit = 6
): DocSearchHit[] => {
  const needle = query.trim().toLowerCase();

  if (needle === "") {
    return [];
  }

  const hits: DocSearchHit[] = [];

  for (const doc of docs) {
    const title = doc.title.toLowerCase();
    const description = doc.description?.toLowerCase() ?? "";
    const bodyIndex = doc.body.toLowerCase().indexOf(needle);
    const inTitle = title.includes(needle);
    const inDescription = description.includes(needle);

    if (!inTitle && !inDescription && bodyIndex === -1) {
      continue;
    }

    let score = 1;

    if (inTitle) {
      score = 3;
    } else if (inDescription) {
      score = 2;
    }

    hits.push({
      description: doc.description,
      score,
      slug: doc.slug,
      snippet:
        bodyIndex === -1
          ? undefined
          : snippetAround(doc.body, bodyIndex, needle.length),
      title: doc.title,
    });
  }

  return hits
    .toSorted(
      (left, right) =>
        right.score - left.score || left.title.localeCompare(right.title, "zh")
    )
    .slice(0, limit);
};
