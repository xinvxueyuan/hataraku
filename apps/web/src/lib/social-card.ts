export interface SocialCardFields {
  category?: string | null;
  date?: string | null;
  description?: string | null;
  title: string;
}

/**
 * The OG card URL for a page, built from the same fields the page renders.
 *
 * The card route accepts plain query fields; one builder means metadata and JSON-LD cannot disagree
 * about which image an article advertises.
 */
export const socialCardUrl = (
  origin: string,
  { category, date, description, title }: SocialCardFields
): string => {
  const card = new URLSearchParams({ title });

  if (description !== null && description !== undefined && description !== "") {
    card.set("description", description);
  }

  if (category !== null && category !== undefined && category !== "") {
    card.set("category", category);
  }

  if (date !== null && date !== undefined && date !== "") {
    card.set("date", date);
  }

  return `${origin}/api/og?${card.toString()}`;
};
