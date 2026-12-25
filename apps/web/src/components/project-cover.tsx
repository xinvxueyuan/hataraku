import { FolderGit2 } from "@hataraku/ui/icons";

import { MediaImage } from "#src/components/media-image.tsx";

export const ProjectCover = ({
  aspectClassName = "aspect-4/3",
  className = "",
  preload = false,
  project,
  sizes = "(min-width: 1024px) 33vw, 100vw",
}: {
  aspectClassName?: string;
  className?: string;
  preload?: boolean;
  project: { coverKey: string | null; title: string };
  sizes?: string;
}) => {
  const hasCover = project.coverKey !== null && project.coverKey.trim() !== "";

  return (
    <div
      className={`project-cover relative overflow-hidden ${aspectClassName} ${className}`}
      data-slot="project-cover"
    >
      {hasCover ? (
        <MediaImage
          alt={`${project.title} 的封面`}
          assetKey={project.coverKey}
          className="relative z-10 object-cover"
          fill
          preload={preload}
          sizes={sizes}
        />
      ) : (
        <span
          aria-hidden="true"
          className="text-foreground/60 absolute inset-0 z-10 flex items-center justify-center"
        >
          <FolderGit2 className="size-9" />
        </span>
      )}
    </div>
  );
};
