import Link from "next/link";

import { baFocusRing } from "#src/components/ba-focus.ts";
import { contentPath } from "#src/components/content-path.ts";
import { headingContainsName } from "#src/components/hero-name.ts";
import { MagneticLink } from "#src/components/magnetic-link.tsx";
import { SearchForm } from "#src/components/search-form.tsx";
import type { SitePost, SiteProfile } from "#src/components/site-content.ts";
import { describeSite } from "#src/components/site-content.ts";
import { SiteLink } from "#src/components/site-link.tsx";
import { TitleTransition } from "#src/components/title-transition.tsx";
import { resolveHeroMeta } from "#src/lib/hero-meta.ts";
import type { PortalModule } from "#src/server/portal.ts";

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeZone: "Asia/Shanghai",
});

const Feature = ({
  label,
  latest,
  href,
}: {
  label: string;
  latest: PortalModule["latest"];
  href: string;
}) => (
  <SiteLink
    className={`${baFocusRing} motion-lift group block min-w-0 rounded-lg`}
    href={latest?.href ?? href}
  >
    <span className="text-muted-foreground flex flex-wrap items-baseline gap-x-3 text-sm">
      {label}
      {latest === null || latest.date.display === null ? null : (
        <time className="tabular-nums" dateTime={latest.date.iso}>
          {latest.date.display}
        </time>
      )}
    </span>
    <span className="font-heading group-hover:text-ring mt-1.5 block text-2xl leading-snug font-bold tracking-tight wrap-anywhere">
      {latest?.title ?? `进入${label}`}
    </span>
  </SiteLink>
);

const RecentWriting = ({ posts }: { posts: readonly SitePost[] }) => (
  <div className="flex flex-col gap-1">
    <div className="flex items-baseline justify-between gap-4">
      <h2 className="ba-section-title font-heading text-foreground text-base font-bold tracking-tight">
        最近写作
      </h2>
      <Link
        className={`${baFocusRing} text-muted-foreground hover:text-ring rounded-md text-xs`}
        href="/blog"
      >
        全部 →
      </Link>
    </div>
    {posts.length === 0 ? (
      <p className="text-muted-foreground text-sm leading-relaxed">
        还没有文章。先从
        <Link
          className={`${baFocusRing} hover:text-ring rounded-sm underline`}
          href="/blog"
        >
          写作
        </Link>
        开始。
      </p>
    ) : (
      <ul className="flex flex-col gap-1">
        {posts.map((post, index) => (
          <li key={post.id}>
            <Link
              className={`${baFocusRing} group hover:bg-muted/60 flex flex-col gap-1 rounded-lg px-2 py-2.5 transition-colors`}
              href={contentPath("/blog", post)}
            >
              <span className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-xs">
                {post.publishedAt === null ? null : (
                  <time
                    className="tabular-nums"
                    dateTime={post.publishedAt.toISOString()}
                  >
                    {dateFormatter.format(post.publishedAt)}
                  </time>
                )}
                {post.readingMinutes === null ? null : (
                  <span>{post.readingMinutes} 分钟</span>
                )}
              </span>
              <TitleTransition name={`post-title-${post.id}`}>
                <span
                  className={`font-heading group-hover:text-ring leading-snug font-bold tracking-tight wrap-anywhere ${
                    index === 0 ? "text-xl" : "text-base"
                  }`}
                >
                  {post.title}
                </span>
              </TitleTransition>
            </Link>
          </li>
        ))}
      </ul>
    )}
  </div>
);

const HeroIdentity = ({
  badge,
  heading,
  nameEn,
}: {
  badge: string;
  heading: string;
  nameEn: string;
}) => (
  <div className="motion-rise motion-rise-1 flex min-w-0 flex-col gap-3">
    {badge.length > 0 ? (
      <p className="ba-chip w-fit text-xs font-semibold">{badge}</p>
    ) : null}
    <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
      <h1 className="ba-section-title font-heading text-foreground text-6xl leading-none font-bold tracking-tight text-balance sm:text-7xl">
        {heading}
      </h1>
      {nameEn.length > 0 && !headingContainsName(heading, nameEn) ? (
        <span className="text-muted-foreground pb-1 text-sm font-medium">
          {nameEn}
        </span>
      ) : null}
    </div>
  </div>
);

const HeroActions = ({
  cta,
  ctaHref,
  meta,
}: {
  cta: string;
  ctaHref: string;
  meta: string;
}) => {
  if (cta.length === 0 || ctaHref.length === 0) {
    return meta.length > 0 ? (
      <p className="motion-rise motion-rise-4 text-muted-foreground text-xs">
        {meta}
      </p>
    ) : null;
  }

  return (
    <div className="motion-rise motion-rise-4 flex flex-wrap items-center gap-x-5 gap-y-2">
      <MagneticLink
        className="ba-action inline-flex min-h-11 items-center justify-center rounded-lg px-5 text-sm font-semibold"
        href={ctaHref}
      >
        {cta}
      </MagneticLink>
      {meta.length > 0 ? (
        <p className="text-muted-foreground text-xs">{meta}</p>
      ) : null}
    </div>
  );
};

const readHero = (profile: SiteProfile | null) => {
  const {
    badge = "",
    cta = "",
    ctaHref = "",
    description = "",
    meta = "",
    title = "",
  } = profile?.hero ?? {};

  return {
    badge,
    cta,
    ctaHref,
    description,
    meta,
    nameEn: profile?.nameEn ?? "",
    title,
  };
};

export const PortalHero = ({
  modules,
  profile,
  recentWriting,
}: {
  modules: readonly PortalModule[];
  profile: SiteProfile | null;
  recentWriting: readonly SitePost[];
}) => {
  const { name, tagline, description } = describeSite(profile);
  const docs = modules.find((entry) => entry.key === "docs");
  const notes = modules.find((entry) => entry.key === "notes");
  const hero = readHero(profile);
  const heading = hero.title.length > 0 ? hero.title : name;
  const lead = hero.description.length > 0 ? hero.description : description;

  const postCount =
    modules.find((entry) => entry.key === "writing")?.count ?? 0;

  const heroMeta = resolveHeroMeta(hero.meta, postCount);

  return (
    <section
      className="border-border grid gap-10 border-b pb-10 wrap-anywhere lg:grid-cols-[minmax(0,1.35fr)_minmax(17rem,0.65fr)] lg:gap-12 lg:pb-14"
      data-slot="portal-hero"
    >
      <div className="flex min-w-0 flex-col gap-6">
        <HeroIdentity
          badge={hero.badge}
          heading={heading}
          nameEn={hero.nameEn}
        />
        <div className="motion-rise motion-rise-2 flex max-w-2xl flex-col gap-3">
          <p className="text-foreground text-xl leading-relaxed font-medium text-balance sm:text-2xl">
            {tagline}
          </p>
          <p className="text-muted-foreground leading-relaxed">{lead}</p>
        </div>
        <div className="motion-rise motion-rise-3 max-w-xl">
          <SearchForm query="" submitVariant="outline" />
        </div>
        <HeroActions cta={hero.cta} ctaHref={hero.ctaHref} meta={heroMeta} />
      </div>

      <div className="motion-rise motion-rise-2 ba-card flex min-w-0 flex-col gap-6 p-5 sm:p-6">
        <div className="flex flex-col gap-6">
          <RecentWriting posts={recentWriting} />
          {notes === undefined ? null : (
            <Feature href={notes.href} label="最近微言" latest={notes.latest} />
          )}
          {docs === undefined ? null : (
            <Feature href={docs.href} label="最近文档" latest={docs.latest} />
          )}
        </div>
      </div>
    </section>
  );
};
