/** `primary` may be a new author who is not in `ids` yet. */
export const movePrimaryAuthor = (
  ids: readonly string[],
  primary: string
): string[] => [primary, ...ids.filter((id) => id !== primary)];
