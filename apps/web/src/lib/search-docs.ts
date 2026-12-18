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

/**
 * Ends a truncated fragment at a natural break instead of the middle of a word.
 *
 * `minEnd` is the end offset of the matched query token inside `text`: trimming never cuts
 * before it, so the snippet always keeps the evidence that earned the hit.
 */
const trimToBreak = (text: string, minEnd = 0): string => {
  for (let index = text.length - 1; index >= minEnd; index -= 1) {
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
  const matchedEnd = index - start + queryLength;
  const tail = truncated ? trimToBreak(text, matchedEnd) : text;

  return `${start > 0 ? "…" : ""}${tail}${truncated ? "…" : ""}`;
};

export const searchDocs = (
  docs: readonly SearchableDoc[],
  query: string,
  limit = 6
): DocSearchHit[] => {
  const tokens = [
    ...new Set(
      query
        .trim()
        .split(/\s+/u)
        .filter((token) => token !== "")
    ),
  ].map((token) => [token, new RegExp(escapeRegExp(token), "iu")] as const);

  if (tokens.length === 0) {
    return [];
  }

  const hits: DocSearchHit[] = [];

  for (const doc of docs) {
    const { title } = doc;
    const description = doc.description ?? "";
    const bodyText = plainBodyOf(doc);
    let score = 0;
    let bodyIndex = -1;
    let bodyMatchLength = 0;
    let matched = true;

    for (const [token, pattern] of tokens) {
      const inTitle = pattern.test(title);
      const inDescription = pattern.test(description);
      const bodyMatch = pattern.exec(bodyText)?.index ?? -1;

      if (!inTitle && !inDescription && bodyMatch === -1) {
        matched = false;
        break;
      }

      if (inTitle) {
        score += 3;
      } else if (inDescription) {
        score += 2;
      } else {
        score += 1;
      }

      if (bodyMatch !== -1 && (bodyIndex === -1 || bodyMatch < bodyIndex)) {
        bodyIndex = bodyMatch;
        bodyMatchLength = token.length;
      }
    }

    if (!matched) {
      continue;
    }

    hits.push({
      description: doc.description,
      score,
      slug: doc.slug,
      snippet:
        bodyIndex === -1
          ? undefined
          : snippetAround(bodyText, bodyIndex, bodyMatchLength),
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
