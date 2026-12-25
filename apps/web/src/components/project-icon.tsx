import { Blocks, Bot, Globe, iconScale } from "@hataraku/ui/icons";

import { projectIconKey } from "#src/lib/project-icons.ts";

const ProjectMark = ({
  className,
  slug,
}: {
  className: string;
  slug: string;
}) => {
  const key = projectIconKey(slug);

  if (key === "xinvstar") {
    return <Globe aria-hidden="true" className={className} />;
  }

  if (key === "lingchu-bot") {
    return <Bot aria-hidden="true" className={className} />;
  }

  return <Blocks aria-hidden="true" className={className} />;
};

/** The curated project mark used on public cards and project detail pages. */
export const ProjectIcon = ({
  className = "",
  slug,
}: {
  className?: string;
  slug: string;
}) => (
  <span
    aria-hidden="true"
    className={`border-border bg-background/95 text-foreground inline-flex size-9 shrink-0 items-center justify-center rounded-full border shadow-sm backdrop-blur-sm ${className}`}
    data-project-icon={projectIconKey(slug)}
    data-slot="project-icon"
  >
    <ProjectMark className={iconScale.lg} slug={slug} />
  </span>
);
