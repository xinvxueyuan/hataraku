import { markdownToPlainText } from "@hataraku/api/plain-text";

import { admonitionsAsBlockquotes } from "#src/lib/markdown/admonitions.ts";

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

const plainBodies = new WeakMap<SearchableDoc, string>();

const plainBodyOf = (doc: SearchableDoc): string => {
  const cached = plainBodies.get(doc);

  if (cached !== undefined) {
    return cached;
  }

  const plain = markdownToPlainText(admonitionsAsBlockquotes(doc.body));

  plainBodies.set(doc, plain);

  return plain;
};

const escapeRegExp = (value: string): string =>
  value.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&");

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
    const body = plainBodyOf(doc);
    const bodyMatch = new RegExp(escapeRegExp(needle), "iu").exec(body);
    const bodyIndex = bodyMatch?.index ?? -1;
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
        bodyMatch === null
          ? undefined
          : snippetAround(body, bodyIndex, bodyMatch[0].length),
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
