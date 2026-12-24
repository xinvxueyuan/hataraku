import Link from "next/link";

import { compactLink } from "@hataraku/components/compact-link";
import { focusRing } from "@hataraku/components/focus-ring";
import { Pager } from "@hataraku/components/pager";
import { Badge } from "@hataraku/ui/components/badge";
import { FolderGit2 } from "@hataraku/ui/icons";

import { ContentFrame } from "#src/components/content-frame.tsx";
import { focusRing as surfaceFocusRing } from "#src/components/focus-ring.ts";
import { MediaImage } from "#src/components/media-image.tsx";
import { PageHeading } from "#src/components/page-heading.tsx";
import { pageMetadata } from "#src/components/page-metadata.ts";
import { absoluteUrl, SITE_LOCALE, siteOrigin } from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { TitleTransition } from "#src/components/title-transition.tsx";
import { projectLinks, projectStatusLabel } from "#src/lib/project-labels.ts";
import { readPage } from "#src/lib/search-params.ts";
import type { SearchParam } from "#src/lib/search-params.ts";
import { collectionPageSchema } from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * The project shelf: published projects in the order the site assigns them.
 *
 * A card is built from the list row alone — no detail fetch — because the list already carries the
 * cover, status, tags and links a card shows. Status is free text in the database, so the label map
 * falls back to the stored value instead of pretending every row fits a known state.
 */

export const generateMetadata = async () => {
  const metadata = await pageMetadata({
    description: "正在维护和已经交付的项目，附源码与访问入口。",
    path: "/projects",
    title: "项目",
  });

  return metadata;
};

const PAGE_SIZE = 12;

type Project = Awaited<
  ReturnType<typeof serverCall.content.projects.list>
>["items"][number];

const hrefFor = (page: number): string =>
  page <= 1 ? "/projects" : `/projects?page=${page}`;

const ProjectCard = ({
  preload,
  project,
}: {
  preload: boolean;
  project: Project;
}) => {
  const coverSource = project.coverKey;
  const links = projectLinks(project);

  return (
    <article className="content-row grid gap-5 p-5 sm:grid-cols-[14rem_minmax(0,1fr)] sm:items-start sm:p-6">
      <div className="bg-muted border-border relative aspect-video overflow-hidden rounded-lg border">
        <MediaImage
          alt={`${project.title} 的封面`}
          assetKey={project.coverKey}
          className="object-cover"
          fill
          preload={preload}
          sizes="(min-width: 640px) 224px, 100vw"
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
          <h2 className="font-heading text-2xl leading-snug font-bold tracking-tight">
            <Link
              className={`${surfaceFocusRing} hover:text-ring rounded-sm`}
              href={`/projects/${project.slug}`}
            >
              <TitleTransition name={`project-title-${project.id}`}>
                <span>{project.title}</span>
              </TitleTransition>
            </Link>
          </h2>
          <span className="flex shrink-0 flex-wrap gap-1">
            {project.featured ? <Badge variant="outline">精选</Badge> : null}
            <Badge variant="secondary">
              {projectStatusLabel(project.status)}
            </Badge>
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

        {links.length === 0 ? null : (
          <ul className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {links.map((link) => (
              <li key={link.href}>
                <a
                  className={`${compactLink} underline underline-offset-4`}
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
  searchParams: Promise<{ page?: SearchParam }>;
}

const ProjectsPage = async ({ searchParams }: PageProps) => {
  const { page: rawPage } = await searchParams;
  const page = readPage(rawPage);

  const [result, origin] = await Promise.all([
    serverCall.content.projects.list({
      page,
      pageSize: PAGE_SIZE,
    }),
    siteOrigin(),
  ]);

  const url = absoluteUrl(origin, "/projects");

  const preloadIndex = result.items.findIndex(
    (project) => project.coverKey !== null && project.coverKey.trim() !== ""
  );

  const projectsGraph: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      collectionPageSchema({
        description: "正在维护和已经交付的项目，附源码与访问入口。",
        items: result.items.map((project) => ({
          name: project.title,
          url: absoluteUrl(origin, `/projects/${project.slug}`),
        })),
        locale: SITE_LOCALE,
        origin,
        title: "项目",
        totalItems: result.total,
        url,
      }),
    ],
  };

  return (
    <ContentFrame>
      <JsonLd data={projectsGraph} />
      <PageHeading
        description={`共 ${result.total} 个项目，按站点设定顺序排列。`}
        title="项目"
      />

      {result.items.length === 0 ? (
        <div className="surface-panel grid max-w-2xl gap-4 p-6">
          <p className="font-heading text-3xl font-bold tracking-tight">
            {result.total === 0 ? "项目还在整理中" : "这一页没有项目了"}
          </p>
          <p className="text-muted-foreground max-w-measure leading-relaxed">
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
        <ul className="flex flex-col gap-3" data-slot="project-list">
          {result.items.map((project, index) => (
            <li key={project.id}>
              <ProjectCard preload={index === preloadIndex} project={project} />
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
