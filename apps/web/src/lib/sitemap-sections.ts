/**
 * Optional top-level sections and the rule that keeps an empty one out of the sitemap.
 *
 * The home page already drops a module with nothing in it; the sitemap follows the same rule so a
 * crawler is not sent to a section the site itself does not present as a destination yet.
 */
export type OptionalSection = "changelog" | "diary" | "notes";

export interface SectionScopedPage {
  requires?: OptionalSection;
}

export const filterAvailablePages = <Page extends SectionScopedPage>(
  pages: readonly Page[],
  available: Readonly<Record<OptionalSection, boolean>>
): Page[] =>
  pages.filter(
    (page) => page.requires === undefined || available[page.requires]
  );
