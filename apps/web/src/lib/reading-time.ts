/**
 * A conservative reading-time estimate for posts that predate the `readingMinutes` column.
 *
 * Chinese characters are counted individually at 400 per minute; Latin words at 200 per minute.
 * The markdown syntax stays in the count on purpose: it is a small, consistent overestimate, and a
 * reader would rather see "6 分钟" than no estimate at all.
 */
const CJK_CHARACTER =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;

const LATIN_WORD = /[A-Za-z0-9]+/gu;

export const estimateReadingMinutes = (markdown: string): number => {
  const cjk = markdown.match(CJK_CHARACTER)?.length ?? 0;
  const words = markdown.match(LATIN_WORD)?.length ?? 0;

  return Math.max(1, Math.ceil(cjk / 400 + words / 200));
};
