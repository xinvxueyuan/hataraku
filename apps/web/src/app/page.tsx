import type { Metadata } from "next";
import Link from "next/link";

import { ModuleTile } from "@hataraku/components/module-tile";
import { Badge } from "@hataraku/ui/components/badge";

import { AuthorByline } from "#src/components/author-byline.tsx";
import { homeMetadata } from "#src/components/page-metadata.ts";
import { PortalHero } from "#src/components/portal-hero.tsx";
import { PostCard } from "#src/components/post-card.tsx";
import { ProjectCover } from "#src/components/project-cover.tsx";
import { ProjectIcon } from "#src/components/project-icon.tsx";
import { loadSiteProfile } from "#src/components/site-content.ts";
import { SiteLink } from "#src/components/site-link.tsx";
import { projectStageLabel } from "#src/lib/project-labels.ts";
import { loadPortal } from "#src/server/portal.ts";
import { serverCall } from "#src/server/query.ts";

export const generateMetadata = async (): Promise<Metadata> =>
  await homeMetadata();

const HomePage = async () => {
  const [profile, portal, authors] = await Promise.all([
    loadSiteProfile(),
    loadPortal(),
    serverCall.authors.list(),
  ]);

  const hero = profile?.hero;
  const { modules } = portal;

  return (
    <div className="flex flex-col gap-16 lg:gap-36" data-slot="portal">
      <div className="full-bleed relative isolate -mt-10 overflow-hidden lg:-mt-16">
        <div
          aria-hidden="true"
          className="observatory-sky absolute inset-0 -z-10"
        />
        <div className="site-container mx-auto w-full px-4 py-10 sm:px-6 lg:px-12 lg:py-16">
          <PortalHero
            authors={authors}
            cta={hero?.cta ?? ""}
            ctaHref={hero?.ctaHref ?? ""}
            modules={modules}
            profile={profile}
            posts={portal.recentWriting}
          />
        </div>
      </div>
      {portal.recentWriting.length === 0 ? null : (
        <section
          aria-labelledby="writing-heading"
          className="flex flex-col gap-6"
        >
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <p className="text-muted-foreground font-mono text-xs tracking-widest">
                01 / WRITING
              </p>
              <h2
                className="font-heading text-3xl font-semibold sm:text-4xl"
                id="writing-heading"
              >
                最新写作
              </h2>
            </div>
            <Link
              className="hover:text-ring inline-flex min-h-11 items-center text-sm"
              href="/blog"
            >
              全部写作 →
            </Link>
          </div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {portal.recentWriting.map((post, index) => (
              <PostCard
                key={post.id}
                lead={index === 0}
                post={post}
                preload={index === 0}
              />
            ))}
          </div>
        </section>
      )}
      {portal.projects.length === 0 ? null : (
        <section
          aria-labelledby="projects-heading"
          className="flex flex-col gap-6"
        >
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <p className="text-muted-foreground font-mono text-xs tracking-widest">
                02 / PROJECTS
              </p>
              <h2
                className="font-heading text-3xl font-semibold sm:text-4xl"
                id="projects-heading"
              >
                项目与实验
              </h2>
            </div>
            <Link
              className="hover:text-ring inline-flex min-h-11 items-center text-sm"
              href="/projects"
            >
              全部项目 →
            </Link>
          </div>
          <div
            className="project-rail flex snap-x gap-4 overflow-x-auto pb-3"
            data-slot="project-rail"
          >
            {portal.projects.map((project) => (
              <article
                className="border-border/70 bg-card motion-lift flex w-72 shrink-0 snap-start flex-col gap-3 rounded-lg border p-4 sm:w-80"
                key={project.id}
              >
                <div className="relative">
                  <ProjectCover
                    aspectClassName="aspect-square"
                    className="rounded-md"
                    project={project}
                    sizes="(min-width: 1024px) 300px, 76vw"
                  />
                  <span className="absolute top-3 left-3 z-30 flex flex-wrap gap-1">
                    {project.featured ? (
                      <Badge variant="outline">Featured</Badge>
                    ) : null}
                    <Badge variant="secondary">
                      {projectStageLabel(project.status)}
                    </Badge>
                  </span>
                  <ProjectIcon
                    className="absolute top-3 right-3 z-30"
                    slug={project.slug}
                  />
                </div>
                <h3 className="font-heading text-2xl font-semibold">
                  <Link
                    className="hover:text-ring"
                    href={`/projects/${project.slug}`}
                  >
                    {project.title}
                  </Link>
                </h3>
                {project.description !== null && project.description !== "" ? (
                  <p className="text-muted-foreground font-serif leading-relaxed">
                    {project.description}
                  </p>
                ) : null}
                <div className="mt-auto">
                  <AuthorByline
                    authors={authors.filter(
                      (author) => author.userId === project.authorId
                    )}
                  />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      <nav aria-labelledby="modules-heading" className="flex flex-col gap-6">
        <div>
          <p className="text-muted-foreground font-mono text-xs tracking-widest">
            03 / INDEX
          </p>
          <h2
            className="font-heading text-3xl font-semibold"
            id="modules-heading"
          >
            内容索引
          </h2>
        </div>
        <ul className="grid gap-3 md:grid-cols-2">
          {modules.map(({ count, countUnit, href, label, latest }) => (
            <li key={href}>
              <ModuleTile
                description={latest?.title ?? `浏览全部${label}`}
                href={href}
                label={label}
                linkComponent={SiteLink}
                meta={`${count} ${countUnit}`}
              />
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
};

export default HomePage;
