import Link from "next/link";

import { AuthorAvatar } from "#src/components/author-byline.tsx";
import type { AuthorIdentity } from "#src/components/author-byline.tsx";
import { contentPath } from "#src/components/content-path.ts";
import { MagneticLink } from "#src/components/magnetic-link.tsx";
import { Observatory } from "#src/components/observatory.tsx";
import { SearchForm } from "#src/components/search-form.tsx";
import type { SitePost, SiteProfile } from "#src/components/site-content.ts";
import { SiteLink } from "#src/components/site-link.tsx";
import { resolveHeroMeta } from "#src/lib/hero-meta.ts";
import type { PortalModule } from "#src/server/portal-modules.ts";

const HeroAction = ({ cta, href }: { cta: string; href: string }) => {
  if (cta === "" || href === "") {
    return (
      <Link
        className="action-button inline-flex min-h-11 items-center px-5 text-sm font-semibold"
        href="/blog"
      >
        浏览写作 →
      </Link>
    );
  }

  return (
    <MagneticLink
      className="action-button magnetic-link inline-flex min-h-11 items-center px-5 text-sm font-semibold"
      href={href}
    >
      {cta}
    </MagneticLink>
  );
};

const HeroFocus = ({ posts }: { posts: readonly SitePost[] }) => (
  <div className="flex min-w-0 flex-col gap-4">
    <Observatory />
    {posts.length === 0 ? null : (
      <ul className="flex flex-col gap-2">
        {posts.slice(0, 3).map((post) => (
          <li
            className="content-row flex flex-wrap items-baseline gap-x-3 py-2 text-sm"
            key={post.id}
          >
            <SiteLink
              className="hover:text-ring font-medium"
              href={contentPath("/blog", post)}
            >
              {post.title}
            </SiteLink>
            {post.readingMinutes === null ? null : (
              <span className="text-muted-foreground text-xs">
                {post.readingMinutes} 分钟
              </span>
            )}
            {post.publishedAt === null ? null : (
              <time
                className="text-muted-foreground text-xs"
                dateTime={post.publishedAt.toISOString()}
              >
                {post.publishedAt.toLocaleDateString("zh-CN", {
                  timeZone: "Asia/Shanghai",
                })}
              </time>
            )}
          </li>
        ))}
      </ul>
    )}
  </div>
);

const HeroDocs = ({ latest }: { latest: PortalModule["latest"] }) => {
  if (latest === null) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <SiteLink
        className="text-muted-foreground hover:text-ring text-sm"
        href={latest.href}
      >
        最近文档 · {latest.title}
      </SiteLink>
      {latest.date.iso === null ? null : (
        <time
          className="text-muted-foreground text-xs"
          dateTime={latest.date.iso}
        >
          {latest.date.display}
        </time>
      )}
    </div>
  );
};

const HeroAuthors = ({ authors }: { authors: readonly AuthorIdentity[] }) => {
  if (authors.length === 0) {
    return null;
  }

  return (
    <div className="flex max-w-full flex-wrap items-center gap-3">
      <div className="flex max-w-full flex-wrap -space-x-2 gap-y-1">
        {authors.slice(0, 6).map((author) => (
          <AuthorAvatar author={author} key={author.slug} />
        ))}
      </div>
      <Link
        className="hover:text-ring inline-flex min-h-11 items-center text-sm font-medium"
        href="/authors"
      >
        认识作者 →
      </Link>
    </div>
  );
};

const HeroDescription = ({ description }: { description: string }) =>
  description === "" ? null : (
    <p className="text-muted-foreground font-serif">{description}</p>
  );

export const PortalHero = ({
  authors,
  modules,
  cta,
  ctaHref,
  profile,
  posts,
}: {
  authors: readonly AuthorIdentity[];
  modules: readonly PortalModule[];
  cta: string;
  ctaHref: string;
  profile: SiteProfile | null;
  posts: readonly SitePost[];
}) => {
  const hero = profile?.hero;
  const title = hero?.title?.trim() ?? "";
  const badge = hero?.badge?.trim() ?? "";
  const description = hero?.description?.trim() ?? "";

  const meta = resolveHeroMeta(
    hero?.meta ?? "",
    modules.find((entry) => entry.key === "writing")?.count ?? 0
  );

  const docs = modules.find((entry) => entry.key === "docs");

  return (
    <section
      className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-16"
      data-slot="portal-hero"
    >
      <div className="flex min-w-0 flex-col items-start gap-6">
        <p className="text-muted-foreground font-mono text-xs tracking-widest">
          {badge === "" ? "玖弦小站 / EDITORIAL STATION" : badge}
        </p>
        <h1 className="font-heading text-foreground text-5xl leading-tight font-semibold sm:text-7xl">
          {title === "" ? "玖弦小站" : title}
        </h1>
        <div className="flex flex-col gap-2">
          <p className="text-foreground font-serif text-xl leading-relaxed sm:text-2xl">
            可那些没有天赋的人呢 譬如我
          </p>
          <p className="text-muted-foreground font-serif text-base italic">
            Yet what of the ungifted—like me?
          </p>
        </div>
        <HeroDescription description={description} />
        <div className="w-full max-w-md">
          <SearchForm query="" submitVariant="outline" />
        </div>
        <HeroAuthors authors={authors} />
        <HeroAction cta={cta} href={ctaHref} />
        {meta === "" ? null : (
          <p className="text-muted-foreground text-xs">{meta}</p>
        )}
        <HeroDocs latest={docs?.latest ?? null} />
      </div>
      <HeroFocus posts={posts} />
    </section>
  );
};
