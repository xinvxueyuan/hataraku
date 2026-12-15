/**
 * URL query parsing for the public pages.
 *
 * Next hands a repeated key through as an array. The public pages read the first value, so a URL
 * with a duplicated key falls back to ordinary filtering instead of passing an array into a
 * procedure that expects a string.
 */
export type SearchParam = string | string[] | undefined;

export const firstValue = (value?: SearchParam): string | undefined =>
  Array.isArray(value) ? value[0] : value;

/** A page number from the URL; anything that is not a positive integer is page 1. */
export const readPage = (value?: SearchParam): number => {
  const parsed = Number(firstValue(value) ?? "1");

  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
};

/** A single optional filter value; an empty value means "no filter". */
export const readFilter = (value?: SearchParam): string | undefined => {
  const raw = firstValue(value);

  return raw === undefined || raw === "" ? undefined : raw;
};

/** A free-text query, trimmed; an empty box means "no query". */
export const readQuery = (value?: SearchParam): string =>
  firstValue(value)?.trim() ?? "";
