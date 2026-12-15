/**
 * Resolves the live article count in the hero footnote.
 *
 * The footnote is stored copy, so a hand-written number goes stale on the next publish. `{posts}`
 * lets the stored sentence keep its wording while the count comes from the same read the module
 * index uses.
 */
export const resolveHeroMeta = (template: string, postCount: number): string =>
  template.replaceAll("{posts}", String(postCount));
