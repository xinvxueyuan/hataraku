export type ProjectIconKey = "blocks" | "lingchu-bot" | "xinvstar";

export const projectIconKey = (slug: string): ProjectIconKey => {
  const normalized = slug.trim().toLowerCase();

  if (normalized === "xinvstar") {
    return "xinvstar";
  }

  if (normalized === "lingchu-bot") {
    return "lingchu-bot";
  }

  return "blocks";
};
