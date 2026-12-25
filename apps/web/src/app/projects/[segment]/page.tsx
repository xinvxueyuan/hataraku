import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { compactLink } from "@hataraku/components/compact-link";
import { Badge } from "@hataraku/ui/components/badge";

import { assetUrl } from "#src/components/asset-url.ts";
import { AuthorByline } from "#src/components/author-byline.tsx";
import { Breadcrumbs } from "#src/components/breadcrumbs.tsx";
import { ContentFrame } from "#src/components/content-frame.tsx";
import { pageMetadata } from "#src/components/page-metadata.ts";
import { ProjectCover } from "#src/components/project-cover.tsx";
import { ProjectIcon } from "#src/components/project-icon.tsx";
import { ShareActions } from "#src/components/share-actions.tsx";
import { absoluteUrl, SITE_LOCALE, siteOrigin } from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { TitleTransition } from "#src/components/title-transition.tsx";
import { isMissingContent } from "#src/lib/content-lookup.ts";
import { prepareBody } from "#src/lib/prepare-body.ts";
import { projectLinks, projectStageLabel } from "#src/lib/project-labels.ts";
import {
  breadcrumbSchema,
  creativeWorkSchema,
} from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { renderMdxWithToc } from "#src/server/mdx.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * One project and its long-form notes.
 *
 * The project shelf only shows the summary row; the admin editor also stores a markdown body for the
 * decisions and usage notes that do not fit a card. This route is the public home for that body.
 */

interface PageProps {
  params: Promise<{ segment: string }>;
}

const loadProjectOrNull = cache(async (segment: string) => {
  try {
    return await serverCall.content.projects.bySlug({ slug: segment });
  } catch (error) {
    if (isMissingContent(error)) {
      return null;
    }

    throw error;
  }
});

const loadProject = async (segment: string) => {
  const project = await loadProjectOrNull(segment);

  if (project === null) {
    notFound();
  }

  return project;
};

export const generateMetadata = async ({
  params,
}: PageProps): Promise<Metadata> => {
  const { segment } = await params;
  const project = await loadProjectOrNull(segment);

  if (project === null) {
    return { robots: { follow: false, index: false }, title: "项目不存在" };
  }

  return await pageMetadata({
    description: project.description ?? `${project.title} 的项目详情。`,
    keywords: project.tags,
    path: `/projects/${project.slug}`,
    title: project.title,
  });
};

const ProjectPage = async ({ params }: PageProps) => {
  const { segment } = await params;

  const [project, origin] = await Promise.all([
    loadProject(segment),
    siteOrigin(),
  ]);

  const url = absoluteUrl(origin, `/projects/${project.slug}`);

  const author = await serverCall.authors.byUserId({
    userId: project.authorId,
  });

  const cover = assetUrl(project.coverKey);
  const links = projectLinks(project);
  const body = project.bodyMd?.trim() ?? "";

  const rendered =
    body === ""
      ? null
      : await renderMdxWithToc(prepareBody(body, project.title));

  const graph: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      creativeWorkSchema({
        cover,
        description: project.description,
        locale: SITE_LOCALE,
        origin,
        tags: project.tags,
        title: project.title,
        updatedAt: project.updatedAt,
        url,
      }),
      breadcrumbSchema({
        items: [
          { name: "首页", url: `${origin}/` },
          { name: "项目", url: `${origin}/projects` },
          { name: project.title, url },
        ],
      }),
    ],
  };

  return (
    <div className="flex flex-col gap-10" data-slot="project-detail">
      <JsonLd data={graph} />
      <div className="full-bleed border-border/60 relative isolate overflow-hidden border-y">
        <div
          aria-hidden="true"
          className="project-cover absolute inset-0 -z-10 opacity-80"
        />
        <div className="site-container mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-12 lg:py-16">
          <Breadcrumbs
            items={[
              { href: "/", label: "首页" },
              { href: "/projects", label: "项目" },
              { label: project.title },
            ]}
          />
          <article className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-3">
              <ProjectIcon slug={project.slug} />
              <h1 className="section-title font-heading text-foreground text-4xl leading-tight font-bold tracking-tight sm:text-5xl">
                <TitleTransition name={`project-title-${project.id}`}>
                  <span>{project.title}</span>
                </TitleTransition>
              </h1>
              {project.featured ? (
                <Badge variant="outline">Featured</Badge>
              ) : null}
              <Badge variant="secondary">
                {projectStageLabel(project.status)}
              </Badge>
            </div>
            <AuthorByline authors={author === null ? [] : [author]} />
            {project.description === null ? null : (
              <p className="text-muted-foreground font-serif text-xl leading-relaxed">
                {project.description}
              </p>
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
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm print:hidden">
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
          </article>
        </div>
      </div>
      <ContentFrame width="reading">
        <article className="flex flex-col gap-8">
          {project.coverKey === null ||
          project.coverKey.trim() === "" ? null : (
            <ProjectCover
              aspectClassName="aspect-video max-h-[520px]"
              className="border-border rounded-2xl border"
              project={project}
              sizes="(min-width: 1024px) 760px, 100vw"
            />
          )}
          {rendered === null ? (
            <p className="text-muted-foreground border-border rounded-xl border border-dashed p-6">
              这个项目还没有详细说明。
            </p>
          ) : (
            <div
              className="prose prose-neutral dark:prose-invert max-w-none print:max-w-none [&_h2]:scroll-mt-20 [&_h3]:scroll-mt-20 [&_h4]:scroll-mt-20"
              data-slot="project-body"
            >
              {rendered.content}
            </div>
          )}
          <ShareActions label="分享这个项目" title={project.title} url={url} />
        </article>
      </ContentFrame>
    </div>
  );
};

export default ProjectPage;
