export const movePrimaryAuthor = (
  ids: readonly string[],
  primary: string
): string[] => [primary, ...ids.filter((id) => id !== primary)];
