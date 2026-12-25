import type { Route } from "next";
import Link from "next/link";

import { AuthorByline } from "#src/components/author-byline.tsx";
import { contentPath } from "#src/components/content-path.ts";
import { focusRing } from "#src/components/focus-ring.ts";
import { hasCover, PostCover } from "#src/components/post-cover.tsx";
import type { SitePost } from "#src/components/site-content.ts";
import { TitleTransition } from "#src/components/title-transition.tsx";

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeZone: "Asia/Shanghai",
});

const Meta = ({ post }: { post: SitePost }) => (
  <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs">
    {post.publishedAt === null ? null : (
      <time dateTime={post.publishedAt.toISOString()}>
        {dateFormatter.format(post.publishedAt)}
      </time>
    )}
    {post.readingMinutes === null ? null : (
      <span>{post.readingMinutes} 分钟</span>
    )}
  </div>
);

export const PostCard = ({
  lead = false,
  post,
  preload = false,
  tagHref,
}: {
  lead?: boolean;
  post: SitePost;
  preload?: boolean;
  tagHref?: (tag: string) => Route;
}) => {
  const cover = hasCover(post.coverKey);

  const cardClass = `border-border/70 bg-card rounded-lg border shadow-surface ${
    lead ? "p-5 sm:p-7 md:col-span-2" : "p-5"
  }`;

  if (lead) {
    return (
      <article
        className={`${cardClass} flex flex-col gap-4 wrap-anywhere`}
        data-slot="post-card"
      >
        <Meta post={post} />
        <div
          className={
            cover
              ? "grid gap-5 md:grid-cols-[minmax(0,1fr)_14rem] md:items-start"
              : ""
          }
        >
          <div className="flex min-w-0 flex-col gap-3">
            <h3 className="font-heading text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">
              <Link
                className={`${focusRing} hover:text-ring rounded-sm`}
                href={contentPath("/blog", post)}
              >
                <TitleTransition name={`post-title-${post.id}`}>
                  <span>{post.title}</span>
                </TitleTransition>
              </Link>
            </h3>
            {post.description === null || post.description === "" ? null : (
              <p className="text-muted-foreground font-serif leading-relaxed">
                {post.description}
              </p>
            )}
            <AuthorByline authors={post.authors} />
            {tagHref === undefined || post.tags.length === 0 ? null : (
              <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                {post.tags.slice(0, 3).map((tag) => (
                  <Link
                    className={`${focusRing} label-chip hover:border-border inline-flex min-h-6 max-w-full items-center`}
                    href={tagHref(tag)}
                    key={tag}
                  >
                    #{tag}
                  </Link>
                ))}
                {post.tags.length > 3 ? (
                  <span>+{post.tags.length - 3}</span>
                ) : null}
              </div>
            )}
          </div>
          {cover ? (
            <PostCover
              aspectClassName="aspect-4/3"
              coverKey={post.coverKey}
              preload={preload}
              sizes="(min-width: 768px) 224px, 100vw"
              title={post.title}
            />
          ) : null}
        </div>
      </article>
    );
  }

  return (
    <article
      className={`${cardClass} motion-lift flex h-full min-w-0 flex-col gap-3 wrap-anywhere`}
      data-slot="post-card"
    >
      {cover ? (
        <PostCover
          aspectClassName="aspect-4/3"
          coverKey={post.coverKey}
          preload={preload}
          sizes="(min-width: 1024px) 33vw, 100vw"
          title={post.title}
        />
      ) : null}
      <Meta post={post} />
      <h3 className="font-heading text-xl leading-snug font-semibold tracking-tight">
        <Link
          className={`${focusRing} hover:text-ring rounded-sm`}
          href={contentPath("/blog", post)}
        >
          <TitleTransition name={`post-title-${post.id}`}>
            <span>{post.title}</span>
          </TitleTransition>
        </Link>
      </h3>
      {post.description === null || post.description === "" ? null : (
        <p className="text-muted-foreground font-serif text-sm leading-relaxed">
          {post.description}
        </p>
      )}
      <div className="mt-auto flex flex-col gap-3">
        <AuthorByline authors={post.authors} />
        {tagHref === undefined || post.tags.length === 0 ? null : (
          <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {post.tags.slice(0, 3).map((tag) => (
              <Link
                className={`${focusRing} label-chip hover:border-border inline-flex min-h-6 max-w-full items-center`}
                href={tagHref(tag)}
                key={tag}
              >
                #{tag}
              </Link>
            ))}
            {post.tags.length > 3 ? <span>+{post.tags.length - 3}</span> : null}
          </div>
        )}
      </div>
    </article>
  );
};
