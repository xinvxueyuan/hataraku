import type { Metadata } from "next";
import Link from "next/link";

import { ModuleTile } from "@hataraku/components/module-tile";

import { AuthorByline } from "#src/components/author-byline.tsx";
import { contentPath } from "#src/components/content-path.ts";
import { homeMetadata } from "#src/components/page-metadata.ts";
import { PortalHero } from "#src/components/portal-hero.tsx";
import { loadSiteProfile } from "#src/components/site-content.ts";
import { SiteLink } from "#src/components/site-link.tsx";
import { loadPortal } from "#src/server/portal.ts";
import { serverCall } from "#src/server/query.ts";

export const generateMetadata = async (): Promise<Metadata> =>
  await homeMetadata();

const date = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeZone: "Asia/Shanghai",
});

const HomePage = async () => {
  const [profile, portal, authors] = await Promise.all([
    loadSiteProfile(),
    loadPortal(),
    serverCall.authors.list(),
  ]);

  const hero = profile?.hero;
  const { modules } = portal;

  return (
    <div className="flex flex-col gap-16 lg:gap-36 lg:pt-20" data-slot="portal">
      <PortalHero
        authors={authors}
        cta={hero?.cta ?? ""}
        ctaHref={hero?.ctaHref ?? ""}
        modules={modules}
        profile={profile}
        posts={portal.recentWriting}
      />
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
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
            {portal.recentWriting.map((post, index) => (
              <article
                className={
                  index === 0
                    ? "surface-panel flex flex-col gap-4 p-6 sm:p-8"
                    : "content-row flex flex-col gap-3 py-5"
                }
                key={post.id}
              >
                {post.publishedAt === null ? null : (
                  <time
                    className="text-muted-foreground font-mono text-xs"
                    dateTime={post.publishedAt.toISOString()}
                  >
                    {date.format(post.publishedAt)}
                  </time>
                )}
                <h3
                  className={
                    index === 0
                      ? "font-heading text-2xl font-semibold sm:text-3xl"
                      : "font-heading text-xl font-semibold"
                  }
                >
                  <Link
                    className="hover:text-ring"
                    href={contentPath("/blog", post)}
                  >
                    {post.title}
                  </Link>
                </h3>
                {index === 0 &&
                post.description !== null &&
                post.description !== "" ? (
                  <p className="text-muted-foreground font-serif leading-relaxed">
                    {post.description}
                  </p>
                ) : null}
                <AuthorByline authors={post.authors} />
              </article>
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
          <div className="grid gap-6 md:grid-cols-2">
            {portal.projects.map((project) => (
              <article
                className="surface-panel motion-lift flex min-w-0 flex-col gap-3 p-6 sm:p-8"
                key={project.id}
              >
                <span className="text-muted-foreground font-mono text-xs uppercase">
                  {project.status}
                </span>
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
                <AuthorByline
                  authors={authors.filter(
                    (author) => author.userId === project.authorId
                  )}
                />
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
