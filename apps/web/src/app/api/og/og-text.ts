/**
 * Text budget for the 1200×630 share card.
 *
 * The card is a teaser, not the article: both fields are clamped by grapheme, so a long CJK title
 * or a ZWJ emoji cannot overrun the frame. The size tiers read the same grapheme count, so a title
 * made of emoji does not drop a tier as if each UTF-16 code unit were a character.
 */
const segmenter = new Intl.Segmenter("zh-CN", { granularity: "grapheme" });

export const MAX_TITLE = 80;
export const MAX_DESCRIPTION = 84;
export const MAX_CATEGORY = 20;

const graphemes = (value: string): string[] =>
  [...segmenter.segment(value)].map((part) => part.segment);

export const graphemeCount = (value: string): number => graphemes(value).length;

/**
 * Query text is untrusted: drop control characters and tag delimiters, then clamp by grapheme.
 *
 * A truncated title or description keeps the ellipsis inside the budget, so the card says it is a
 * teaser instead of ending mid-word.
 */
export const clamp = (
  raw: string | null,
  max: number,
  ellipsis = false
): string => {
  if (raw === null) {
    return "";
  }

  const cleaned = raw
    .replaceAll(/[\p{Cc}<>]/gu, " ")
    .replaceAll(/\s+/gu, " ")
    .trim();

  const parts = graphemes(cleaned);

  if (parts.length <= max) {
    return parts.join("").trim();
  }

  return ellipsis
    ? `${parts
        .slice(0, max - 1)
        .join("")
        .trimEnd()}…`
    : parts.slice(0, max).join("").trim();
};

export const sizeForTitle = (length: number): number => {
  if (length > 64) {
    return 46;
  }

  if (length > 40) {
    return 52;
  }

  return length > 26 ? 60 : 70;
};
