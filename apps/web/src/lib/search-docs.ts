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

const cleanProse = (text: string): string =>
  text
    .replaceAll("`", "")
    .replaceAll(/^\s{0,3}(?:#{1,6}|>|[-*+]|\d+\.)\s+/gmu, "")
    .replaceAll(
      /(?<![\p{L}\p{N}])__(?<text>[^_\n]+?)__(?![\p{L}\p{N}])/gu,
      "$<text>"
    )
    .replaceAll(
      /(?<![\p{L}\p{N}])_(?<text>[^_\n]+?)_(?![\p{L}\p{N}])/gu,
      "$<text>"
    )
    .replaceAll(/[*|]/gu, " ");

const compact = (text: string): string => {
  const withoutFences = text.replaceAll(/```[\s\S]*?```/gu, " ");

  const withoutLinks = withoutFences
    .replaceAll(/!\[[^\]]*\]\([^)]*\)/gu, " ")
    .replaceAll(/\[(?<label>[^\]]*)\]\([^)]*\)/gu, "$<label>");

  const parts = withoutLinks.split(/(?<code>`[^`]*`)/gu);

  const joined = parts
    .map((part) =>
      part.length >= 2 && part.startsWith("`") && part.endsWith("`")
        ? part.slice(1, -1)
        : cleanProse(part)
    )
    .join("");

  return joined.replaceAll(/\s+/gu, " ").trim();
};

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
  const text = body.slice(start, end);
  const truncated = end < body.length;
  const tail = truncated ? trimToBreak(text) : text;

  return `${start > 0 ? "…" : ""}${tail}${truncated ? "…" : ""}`;
};

const snippetFor = (
  body: string,
  needle: string,
  bodyIndex: number
): string | undefined => {
  const compacted = compact(body);
  const index = compacted.toLowerCase().indexOf(needle);

  if (index !== -1) {
    return snippetAround(compacted, index, needle.length);
  }

  if (bodyIndex === -1) {
    return undefined;
  }

  const start = Math.max(0, bodyIndex - 40);
  const end = Math.min(body.length, bodyIndex + needle.length + 90);
  const text = compact(body.slice(start, end));
  const truncated = end < body.length;

  return `${start > 0 ? "…" : ""}${truncated ? trimToBreak(text) : text}${truncated ? "…" : ""}`;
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
      snippet: snippetFor(doc.body, needle, bodyIndex),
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
