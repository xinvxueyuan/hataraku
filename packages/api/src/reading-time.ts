/**
 * A conservative reading-time estimate for a post body.
 *
 * Chinese characters are counted individually at 400 per minute; Latin words at 200 per minute.
 * The markdown syntax stays in the count on purpose: it is a small, consistent overestimate, and a
 * reader would rather see "6 分钟" than no estimate at all.
 */
const CJK_CHARACTER =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;

const LATIN_WORD = /[A-Za-z0-9]+/gu;

const counts = (markdown: string) => ({
  cjk: markdown.match(CJK_CHARACTER)?.length ?? 0,
  words: markdown.match(LATIN_WORD)?.length ?? 0,
});

export const estimateReadingMinutes = (markdown: string): number => {
  const { cjk, words } = counts(markdown);

  return Math.max(1, Math.ceil(cjk / 400 + words / 200));
};

/**
 * The stored reading time: null when the body is missing or has nothing countable to read, so an
 * empty draft does not advertise "1 分钟" and a structural-only body does not invent a duration.
 */
export const readingMinutesFor = (markdown: string | null): number | null => {
  if (markdown === null) {
    return null;
  }

  const { cjk, words } = counts(markdown);

  if (cjk === 0 && words === 0) {
    return null;
  }

  return Math.max(1, Math.ceil(cjk / 400 + words / 200));
};
