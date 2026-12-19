const STATUS_LABELS = new Map([
  ["active", "进行中"],
  ["archived", "已归档"],
  ["planned", "计划中"],
  ["wip", "筹备中"],
]);

export const projectStatusLabel = (status: string): string =>
  STATUS_LABELS.get(status) ?? status;

export interface ProjectLink {
  href: string;
  label: string;
}

/** The external destinations a project card or detail page may offer, deduplicated by URL. */
export const projectLinks = (project: {
  link: string | null;
  repo: string | null;
}): ProjectLink[] => {
  const links = new Map<string, string>();

  if (project.link !== null && project.link.trim() !== "") {
    links.set(project.link, "访问项目");
  }

  if (project.repo !== null && project.repo.trim() !== "") {
    links.set(project.repo, links.has(project.repo) ? "访问项目" : "源码");
  }

  return [...links.entries()].map(([href, label]) => ({ href, label }));
};
