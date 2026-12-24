import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { readingMinutesFor } from "@hataraku/api/reading-time";
import { compactLink } from "@hataraku/components/compact-link";

import { ArticleToc, ArticleTocMobile } from "#src/components/article-toc.tsx";
import { AuthorByline } from "#src/components/author-byline.tsx";
import { Breadcrumbs } from "#src/components/breadcrumbs.tsx";
import { contentPath } from "#src/components/content-path.ts";
import { focusRing } from "#src/components/focus-ring.ts";
import { PostCover } from "#src/components/post-cover.tsx";
import { ShareActions } from "#src/components/share-actions.tsx";
import {
  absoluteUrl,
  dateOnly,
  SITE_FEED_TYPES,
  SITE_LOCALE,
  siteOrigin,
} from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { TitleTransition } from "#src/components/title-transition.tsx";
import { isMissingContent } from "#src/lib/content-lookup.ts";
import { prepareBody } from "#src/lib/prepare-body.ts";
import { socialCardUrl } from "#src/lib/social-card.ts";
import { articleSchema, breadcrumbSchema } from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { renderMdxWithToc } from "#src/server/mdx.ts";
import { getQueryClient, serverApi, serverCall } from "#src/server/query.ts";

/**
 * Article page. The body is MDX stored in Postgres and rendered on the server by `renderMdxWithToc`,
 * which owns the sandbox that keeps a body from evaluating code.
 */

interface PageProps {
  params: Promise<{ segment: string }>;
}

type Article = Awaited<ReturnType<typeof serverCall.posts.byRef>>;

/**
 * Reads the post through the API server and turns a missing or unpublished slug into a 404.
 *
 * The procedure is public, so a detail read fails only as NOT_FOUND or BAD_REQUEST (a malformed
 * segment); anything else is a real fault and is left to Next to report rather than being flattened
 * into a 404.
 */
const loadPostOrNull = async (segment: string): Promise<Article | null> => {
  const queryClient = getQueryClient();
  const options = serverApi.posts.byRef.queryOptions({ input: { segment } });

  try {
    await queryClient.query(options);
  } catch (error) {
    if (isMissingContent(error)) {
      return null;
    }

    throw error;
  }

  return await (queryClient.getQueryData(options.queryKey) ?? null);
};

const loadPost = async (segment: string): Promise<Article> => {
  const post = await loadPostOrNull(segment);

  if (post === null) {
    notFound();
  }

  return post;
};

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeZone: "Asia/Shanghai",
});

const loadArticle = async (segment: string) => {
  try {
    const [post, adjacent, related] = await Promise.all([
      loadPost(segment),
      serverCall.posts.adjacent({ segment }),
      serverCall.posts.related({ limit: 3, segment }),
    ]);

    return { adjacent, post, related };
  } catch (error) {
    if (isMissingContent(error)) {
      notFound();
    }

    throw error;
  }
};

type Adjacent = Awaited<ReturnType<typeof serverCall.posts.adjacent>>;

type RelatedPost = Awaited<ReturnType<typeof serverCall.posts.related>>[number];

const ArticleByline = ({ post }: { post: Article }) => {
  const updated =
    post.updatedAt !== null &&
    post.publishedAt !== null &&
    post.updatedAt.getTime() > post.publishedAt.getTime()
      ? post.updatedAt
      : null;

  return (
    <>
      <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        {post.publishedAt === null ? null : (
          <time dateTime={post.publishedAt.toISOString()}>
            {dateFormatter.format(post.publishedAt)}
          </time>
        )}
        {post.readingMinutes === null ? null : (
          <span>约 {post.readingMinutes} 分钟</span>
        )}
        {post.category === null ? null : (
          <Link
            className={`${compactLink} hover:text-foreground hover:underline`}
            href={`/blog/taxonomy/category/${encodeURIComponent(post.category.slug)}`}
          >
            {post.category.name}
          </Link>
        )}
        {updated === null ? null : (
          <span>
            更新于{" "}
            <time dateTime={updated.toISOString()}>
              {dateFormatter.format(updated)}
            </time>
          </span>
        )}
      </div>
      <AuthorByline authors={post.authors} />
      {post.tags.length === 0 ? null : (
        <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          {post.tags.map((tag) => (
            <Link
              className={`${focusRing} label-chip hover:border-border inline-flex min-h-6 max-w-full items-center`}
              href={`/blog/taxonomy/tag/${encodeURIComponent(tag)}`}
              key={tag}
            >
              #{tag}
            </Link>
          ))}
        </div>
      )}
    </>
  );
};

const RelatedPosts = ({ posts }: { posts: readonly RelatedPost[] }) => {
  if (posts.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="related-heading"
      className="border-border flex flex-col gap-4 border-t pt-8 print:hidden"
    >
      <h2
        className="text-muted-foreground text-xs font-semibold tracking-wide uppercase"
        id="related-heading"
      >
        继续阅读
      </h2>
      <ul className="grid gap-3 sm:grid-cols-3">
        {posts.map((item) => (
          <li key={item.id}>
            <Link
              className="content-row group flex h-full flex-col gap-2 p-4"
              href={contentPath("/blog", item)}
            >
              <span className="font-heading group-hover:text-ring leading-snug font-bold tracking-tight">
                <TitleTransition name={`post-title-${item.id}`}>
                  <span>{item.title}</span>
                </TitleTransition>
              </span>
              <span className="text-muted-foreground mt-auto flex flex-wrap items-center gap-x-2 text-xs">
                {item.publishedAt === null ? null : (
                  <time dateTime={item.publishedAt.toISOString()}>
                    {dateFormatter.format(item.publishedAt)}
                  </time>
                )}
                {item.readingMinutes === null ? null : (
                  <span>{item.readingMinutes} 分钟</span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};

const AdjacentPosts = ({ adjacent }: { adjacent: Adjacent }) => {
  if (adjacent.previous === null && adjacent.next === null) {
    return null;
  }

  return (
    <nav
      aria-label="上一篇与下一篇"
      className="border-border grid gap-3 border-t pt-6 text-sm sm:grid-cols-2 print:hidden"
    >
      {adjacent.previous === null ? null : (
        <Link
          className="content-row flex flex-col gap-1 p-4"
          href={contentPath("/blog", adjacent.previous)}
          rel="prev"
        >
          <span className="text-muted-foreground text-xs">← 上一篇</span>
          <span className="leading-snug font-medium">
            <TitleTransition name={`post-title-${adjacent.previous.id}`}>
              <span>{adjacent.previous.title}</span>
            </TitleTransition>
          </span>
        </Link>
      )}
      {adjacent.next === null ? null : (
        <Link
          className={`content-row flex flex-col gap-1 p-4 sm:text-right ${
            adjacent.previous === null ? "sm:col-start-2" : ""
          }`}
          href={contentPath("/blog", adjacent.next)}
          rel="next"
        >
          <span className="text-muted-foreground text-xs">下一篇 →</span>
          <span className="leading-snug font-medium">
            <TitleTransition name={`post-title-${adjacent.next.id}`}>
              <span>{adjacent.next.title}</span>
            </TitleTransition>
          </span>
        </Link>
      )}
    </nav>
  );
};

export const generateMetadata = async ({
  params,
}: PageProps): Promise<Metadata> => {
  const { segment } = await params;
  const post = await loadPostOrNull(segment);

  if (post === null) {
    return { robots: { follow: false, index: false }, title: "文章不存在" };
  }

  const origin = await siteOrigin();

  const published =
    post.publishedAt === null ? "" : (dateOnly(post.publishedAt) ?? "");

  const image = socialCardUrl(origin, {
    category: post.category?.name,
    date: published,
    description: post.description,
    title: post.title,
  });

  const modified = post.updatedAt ?? post.publishedAt;

  return {
    alternates: {
      canonical: contentPath("/blog", post),
      types: SITE_FEED_TYPES,
    },
    authors: post.authors.map((author) => ({
      name: author.displayName,
      url: `${origin}/authors/${author.slug}`,
    })),
    description: post.description ?? undefined,
    keywords: post.tags.length === 0 ? undefined : post.tags,
    openGraph: {
      authors: post.authors.map((author) => `${origin}/authors/${author.slug}`),
      description: post.description ?? undefined,
      images: [
        {
          alt: `${post.title} 的分享图`,
          height: 630,
          url: image,
          width: 1200,
        },
      ],
      modifiedTime: modified?.toISOString(),
      publishedTime: post.publishedAt?.toISOString(),
      section: post.category?.name,
      tags: post.tags.length === 0 ? undefined : post.tags,
      title: post.title,
      type: "article",
      url: contentPath("/blog", post),
    },
    title: post.title,
    twitter: {
      card: "summary_large_image",
      description: post.description ?? undefined,
      images: [
        { alt: `${post.title} 的分享图`, height: 630, url: image, width: 1200 },
      ],
      title: post.title,
    },
  };
};

const PostPage = async ({ params }: PageProps) => {
  const { segment } = await params;

  const [{ adjacent, post, related }, origin] = await Promise.all([
    loadArticle(segment),
    siteOrigin(),
  ]);

  const prepared =
    post.bodyMd === null ? null : prepareBody(post.bodyMd, post.title);

  const rendered = prepared === null ? null : await renderMdxWithToc(prepared);
  const headings = rendered?.headings ?? [];
  const articleUrl = absoluteUrl(origin, contentPath("/blog", post));

  const readingMinutes = post.readingMinutes ?? readingMinutesFor(post.bodyMd);

  const displayPost = { ...post, readingMinutes };

  const image = socialCardUrl(origin, {
    category: post.category?.name,
    date: post.publishedAt === null ? null : dateOnly(post.publishedAt),
    description: post.description,
    title: post.title,
  });

  const articleGraph: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      ...post.authors.map((author) => ({
        "@id": `${origin}/authors/${author.slug}`,
        "@type": "Person" as const,
        description: "",
        name: author.displayName,
        url: `${origin}/authors/${author.slug}`,
      })),
      articleSchema({
        image,
        locale: SITE_LOCALE,
        origin,
        post: displayPost,
        url: articleUrl,
      }),
      breadcrumbSchema({
        items: [
          { name: "首页", url: `${origin}/` },
          { name: "写作", url: `${origin}/blog` },
          { name: post.title, url: articleUrl },
        ],
      }),
    ],
  };

  return (
    <section className="flex w-full flex-col gap-6" data-slot="post">
      <JsonLd data={articleGraph} />
      {headings.length > 0 ? <ArticleTocMobile headings={headings} /> : null}
      <Breadcrumbs
        items={[
          { href: "/", label: "首页" },
          { href: "/blog", label: "写作" },
          { label: post.title },
        ]}
      />

      <div className="flex w-full flex-col gap-6 lg:flex-row lg:items-start lg:gap-10">
        <article className="border-border bg-card text-card-foreground shadow-surface rounded-card flex min-w-0 flex-1 flex-col gap-8 p-5 wrap-anywhere sm:p-8 lg:max-w-3xl print:max-w-none print:border-0 print:p-0 print:shadow-none">
          <PostCover
            aspectClassName="aspect-[2/1]"
            coverKey={post.coverKey}
            preload
            sizes="(min-width: 768px) 768px, 100vw"
            title={post.title}
          />

          <header className="flex flex-col gap-3">
            <h1 className="section-title font-heading text-foreground text-4xl leading-tight font-bold tracking-tight sm:text-5xl">
              <TitleTransition name={`post-title-${post.id}`}>
                <span>{post.title}</span>
              </TitleTransition>
            </h1>
            {post.description === null ? null : (
              <p className="text-muted-foreground">{post.description}</p>
            )}
            <ArticleByline post={displayPost} />
          </header>

          {rendered === null ? (
            <p className="text-muted-foreground">这篇文章还没有正文。</p>
          ) : (
            <div
              className="prose prose-neutral dark:prose-invert max-w-measure print:max-w-none [&_h2]:scroll-mt-32 lg:[&_h2]:scroll-mt-20 [&_h3]:scroll-mt-32 lg:[&_h3]:scroll-mt-20 [&_h4]:scroll-mt-32 lg:[&_h4]:scroll-mt-20"
              data-slot="post-body"
            >
              {rendered.content}
            </div>
          )}

          <ShareActions label="分享本文" title={post.title} url={articleUrl} />
          <RelatedPosts posts={related} />
          <AdjacentPosts adjacent={adjacent} />
        </article>

        {headings.length > 0 ? <ArticleToc headings={headings} /> : null}
      </div>
    </section>
  );
};

export default PostPage;
