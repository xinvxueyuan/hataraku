const isNameBoundary = (character: string | undefined): boolean =>
  character === undefined ||
  !/[\p{L}\p{N}\p{M}]/u.test(character) ||
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(
    character
  );

const characterBefore = (text: string, index: number): string | undefined =>
  /.$/su.exec(text.slice(0, index))?.[0];

const characterAfter = (text: string, index: number): string | undefined =>
  /^./su.exec(text.slice(index))?.[0];

/**
 * Whether the headline already spells out the English wordmark.
 *
 * The profile keeps the headline and the English site name in separate fields, and content may
 * repeat the name in the headline. Match whole names only, so a heading like "NightStacking" does
 * not hide the separate wordmark, and compare NFC-normalized text so composed and decomposed
 * spellings of the same name agree. Spaceless CJK scripts count as boundaries because they do not
 * separate words with spaces, and the surrounding characters are read as code points so astral
 * letters and combining marks stay part of the word they belong to.
 */
export const headingContainsName = (
  heading: string,
  nameEn: string
): boolean => {
  const name = nameEn.normalize("NFC").trim().toLowerCase();

  if (name.length === 0) {
    return false;
  }

  const text = heading.normalize("NFC").toLowerCase();
  let index = text.indexOf(name);

  while (index !== -1) {
    if (
      isNameBoundary(characterBefore(text, index)) &&
      isNameBoundary(characterAfter(text, index + name.length))
    ) {
      return true;
    }

    index = text.indexOf(name, index + 1);
  }

  return false;
};
