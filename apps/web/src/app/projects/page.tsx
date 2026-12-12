import { FolderGit2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { focusRing } from "@hataraku/components/focus-ring";
import { Pager } from "@hataraku/components/pager";
import { Badge } from "@hataraku/ui/components/badge";

import { ContentFrame } from "#src/components/content-frame.tsx";
import { MediaImage } from "#src/components/media-image.tsx";
import { PageHeading } from "#src/components/page-heading.tsx";
import { serverCall } from "#src/server/query.ts";

/**
 * The project shelf: published projects in the order the site assigns them.
 *
 * A card is built from the list row alone — no detail fetch — because the list already carries the
 * cover, status, tags and links a card shows. Status is free text in the database, so the label map
 * falls back to the stored value instead of pretending every row fits a known state.
 */

export const metadata: Metadata = {
  description: "正在维护和已经交付的项目，附源码与访问入口。",
  title: "项目",
};

const PAGE_SIZE = 12;

const STATUS_LABELS = new Map([
  ["active", "进行中"],
  ["archived", "已归档"],
  ["wip", "筹备中"],
]);

const statusLabel = (status: string): string =>
  STATUS_LABELS.get(status) ?? status;

type Project = Awaited<
  ReturnType<typeof serverCall.content.projects.list>
>["items"][number];

const readPage = (raw: string | undefined): number => {
  const parsed = Number(raw ?? "1");

  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
};

const hrefFor = (page: number): string =>
  page <= 1 ? "/projects" : `/projects?page=${page}`;

const linksOf = (project: Project): { href: string; label: string }[] => {
  const links = new Map<string, string>();

  if (project.link !== null && project.link.trim() !== "") {
    links.set(project.link, "访问项目");
  }

  if (project.repo !== null && project.repo.trim() !== "") {
    links.set(project.repo, links.has(project.repo) ? "访问项目" : "源码");
  }

  return [...links.entries()].map(([href, label]) => ({ href, label }));
};

const ProjectCard = ({ project }: { project: Project }) => {
  const coverSource = project.coverKey;

  return (
    <article className="grid gap-5 py-7 sm:grid-cols-[14rem_minmax(0,1fr)] sm:items-start">
      <div className="bg-muted relative aspect-video overflow-hidden border">
        <MediaImage
          alt={`${project.title} 的封面`}
          assetKey={project.coverKey}
          className="object-cover"
          fill
        />
        {coverSource === null || coverSource === "" ? (
          <span
            aria-hidden="true"
            className="text-muted-foreground absolute inset-0 flex items-center justify-center"
          >
            <FolderGit2 className="size-8" />
          </span>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="font-heading text-2xl leading-snug font-semibold tracking-tight">
            {project.title}
          </h2>
          <span className="flex shrink-0 flex-wrap gap-1">
            {project.featured ? <Badge variant="outline">精选</Badge> : null}
            <Badge variant="secondary">{statusLabel(project.status)}</Badge>
          </span>
        </div>

        {project.description === null ? null : (
          <p className="text-muted-foreground text-sm">{project.description}</p>
        )}

        {project.tags.length === 0 ? null : (
          <ul className="flex flex-wrap gap-2">
            {project.tags.map((tag) => (
              <li key={tag}>
                <Badge variant="secondary">{tag}</Badge>
              </li>
            ))}
          </ul>
        )}

        {linksOf(project).length === 0 ? null : (
          <ul className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {linksOf(project).map((link) => (
              <li key={link.href}>
                <a
                  className={`${focusRing} underline underline-offset-4`}
                  href={link.href}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
};

interface PageProps {
  searchParams: Promise<{ page?: string }>;
}

const ProjectsPage = async ({ searchParams }: PageProps) => {
  const { page: rawPage } = await searchParams;
  const page = readPage(rawPage);

  const result = await serverCall.content.projects.list({
    page,
    pageSize: PAGE_SIZE,
  });

  return (
    <ContentFrame>
      <PageHeading
        description={`共 ${result.total} 个项目，按站点设定顺序排列。`}
        title="项目"
      />

      {result.items.length === 0 ? (
        <div className="grid max-w-2xl gap-4 border-y py-10">
          <p className="font-heading text-3xl font-semibold tracking-tight">
            {result.total === 0 ? "项目还在整理中" : "这一页没有项目了"}
          </p>
          <p className="text-muted-foreground max-w-prose leading-relaxed">
            {result.total === 0 ? (
              <>
                公开项目整理好后会出现在这里。现在可以先读最近{" "}
                <Link className={`${focusRing} underline`} href="/blog">
                  写作
                </Link>
                ，或者回到{" "}
                <Link className={`${focusRing} underline`} href="/">
                  首页
                </Link>
                。
              </>
            ) : (
              <>
                <Link className={`${focusRing} underline`} href="/projects">
                  回到第一页
                </Link>
                继续浏览。
              </>
            )}
          </p>
        </div>
      ) : (
        <ul data-slot="project-list">
          {result.items.map((project) => (
            <li className="border-t" key={project.id}>
              <ProjectCard project={project} />
            </li>
          ))}
        </ul>
      )}

      <Pager
        currentPage={result.page}
        hrefFor={hrefFor}
        label="项目分页"
        totalPages={result.totalPages}
      />
    </ContentFrame>
  );
};

export default ProjectsPage;
