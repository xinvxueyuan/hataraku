import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { compactLink } from "@hataraku/components/compact-link";
import { Pager } from "@hataraku/components/pager";
import { Badge } from "@hataraku/ui/components/badge";

import { Breadcrumbs } from "#src/components/breadcrumbs.tsx";
import { ContentFrame } from "#src/components/content-frame.tsx";
import { contentPath } from "#src/components/content-path.ts";
import { pageMetadata } from "#src/components/page-metadata.ts";
import { PostCover } from "#src/components/post-cover.tsx";
import { absoluteUrl, SITE_LOCALE, siteOrigin } from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { TitleTransition } from "#src/components/title-transition.tsx";
import { readPage } from "#src/lib/search-params.ts";
import type { SearchParam } from "#src/lib/search-params.ts";
import {
  breadcrumbSchema,
  collectionPageSchema,
} from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { decodeSegment } from "#src/lib/url-segment.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * One category or tag and the articles filed under it.
 *
 * The two kinds differ only in which taxonomy read finds the entry and which filter the post list
 * takes, so they share a loader: `cache` keeps `generateMetadata` and the page from reading twice
 * in one request.
 */

const PAGE_SIZE = 20;

const KINDS = {
  category: { label: "分类" },
  tag: { label: "标签" },
} as const;

type TaxonomyKind = keyof typeof KINDS;

const isKind = (value: string): value is TaxonomyKind =>
  Object.hasOwn(KINDS, value);

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeZone: "Asia/Shanghai",
});

type PostPage = Awaited<ReturnType<typeof serverCall.posts.list>>;

interface TaxonomyDetail {
  categoryNames: Map<string, string>;
  description: string | null;
  kind: TaxonomyKind;
  name: string;
  posts: PostPage;
  slug: string;
}

const loadDetail = cache(
  async (
    kind: TaxonomyKind,
    slug: string,
    page: number
  ): Promise<TaxonomyDetail | null> => {
    if (kind === "category") {
      const categories = await serverCall.taxonomy.categories();
      const category = categories.find((item) => item.slug === slug);

      if (category === undefined) {
        return null;
      }

      const posts = await serverCall.posts.list({
        categorySlug: slug,
        direction: "desc",
        orderBy: "publishedAt",
        page,
        pageSize: PAGE_SIZE,
      });

      return {
        categoryNames: new Map(
          categories.map((item) => [item.slug, item.name])
        ),
        description: category.description,
        kind,
        name: category.name,
        posts,
        slug,
      };
    }

    // minCount 0: an index that lists a tag must be able to open it, even when every post under
    // it is still a draft (the page then says so instead of 404ing on a link the index printed).
    const [tags, categories] = await Promise.all([
      serverCall.taxonomy.tags({
        minCount: 0,
        orderBy: "name",
      }),
      serverCall.taxonomy.categories(),
    ]);

    const tag = tags.find((item) => item.slug === slug);

    if (tag === undefined) {
      return null;
    }

    const posts = await serverCall.posts.list({
      direction: "desc",
      orderBy: "publishedAt",
      page,
      pageSize: PAGE_SIZE,
      tagSlugs: [slug],
    });

    return {
      categoryNames: new Map(categories.map((item) => [item.slug, item.name])),
      description: tag.description,
      kind,
      name: tag.name,
      posts,
      slug,
    };
  }
);

interface PageProps {
  params: Promise<{ slug: string; type: string }>;
  searchParams: Promise<{ page?: SearchParam }>;
}

const hrefFor = (kind: TaxonomyKind, slug: string, page: number): string =>
  page <= 1
    ? `/blog/taxonomy/${kind}/${encodeURIComponent(slug)}`
    : `/blog/taxonomy/${kind}/${encodeURIComponent(slug)}?page=${page}`;

const focusRing =
  "rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none";

export const generateMetadata = async ({
  params,
}: PageProps): Promise<Metadata> => {
  const { type, slug: rawSlug } = await params;
  const slug = decodeSegment(rawSlug);

  if (!isKind(type)) {
    return { robots: { follow: false, index: false }, title: "未找到" };
  }

  const detail = await loadDetail(type, slug, 1);

  if (detail === null) {
    return { robots: { follow: false, index: false }, title: "未找到" };
  }

  return await pageMetadata({
    description:
      detail.description ??
      `${KINDS[type].label}「${detail.name}」下的全部文章。`,
    path: `/blog/taxonomy/${type}/${encodeURIComponent(detail.slug)}`,
    robots:
      detail.posts.total === 0 ? { follow: false, index: false } : undefined,
    title: `${KINDS[type].label}：${detail.name}`,
  });
};

const TaxonomyDetailPage = async ({ params, searchParams }: PageProps) => {
  const [{ type, slug: rawSlug }, { page: rawPage }] = await Promise.all([
    params,
    searchParams,
  ]);

  const slug = decodeSegment(rawSlug);
  const page = readPage(rawPage);

  if (!isKind(type)) {
    notFound();
  }

  const [detail, origin] = await Promise.all([
    loadDetail(type, slug, page),
    siteOrigin(),
  ]);

  if (detail === null) {
    notFound();
  }

  const { label } = KINDS[detail.kind];
  const { posts } = detail;

  const url = absoluteUrl(
    origin,
    `/blog/taxonomy/${detail.kind}/${encodeURIComponent(detail.slug)}`
  );

  const listGraph: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      collectionPageSchema({
        description:
          detail.description ?? `${label}「${detail.name}」下的全部文章。`,
        items: posts.items.map((post) => ({
          name: post.title,
          url: absoluteUrl(origin, contentPath("/blog", post)),
        })),
        locale: SITE_LOCALE,
        origin,
        title: `${label}：${detail.name}`,
        totalItems: posts.total,
        url,
      }),
      breadcrumbSchema({
        items: [
          { name: "首页", url: `${origin}/` },
          { name: "分类与标签", url: `${origin}/blog/taxonomy` },
          { name: `${label}：${detail.name}`, url },
        ],
      }),
    ],
  };

  return (
    <ContentFrame width="reading">
      <JsonLd data={listGraph} />
      <header className="flex flex-col gap-2">
        <Breadcrumbs
          items={[
            { href: "/", label: "首页" },
            { href: "/blog/taxonomy", label: "分类与标签" },
            { label: `${label}：${detail.name}` },
          ]}
        />
        <h1 className="ba-section-title font-heading text-foreground text-4xl leading-tight font-bold tracking-tight sm:text-5xl">
          {label}：{detail.name}
        </h1>
        {detail.description === null ? null : (
          <p className="text-muted-foreground">{detail.description}</p>
        )}
        <p className="text-muted-foreground text-sm">
          共 {posts.total} 篇文章
          {posts.totalPages > 1 && posts.page <= posts.totalPages
            ? `，第 ${posts.page} / ${posts.totalPages} 页`
            : null}
        </p>
      </header>

      {posts.items.length === 0 ? (
        <p className="text-muted-foreground ba-card p-6">
          {posts.total === 0
            ? `这个${label}下还没有文章。等有文章归入${label}「${detail.name}」后，它们会出现在这里——先去归档挑一篇读读。`
            : "这一页没有文章了。"}
          {page > 1 ? (
            <>
              {" "}
              <a
                className={`${focusRing} underline`}
                href={hrefFor(detail.kind, detail.slug, 1)}
              >
                回到第一页
              </a>
              。
            </>
          ) : (
            <>
              {" "}
              <Link className={`${focusRing} underline`} href="/blog/archive">
                去归档看看
              </Link>
              。
            </>
          )}
        </p>
      ) : (
        <ul className="flex flex-col gap-3" data-slot="taxonomy-posts">
          {posts.items.map((post) => (
            <li key={post.id}>
              <article className="ba-content-row flex gap-4 p-4">
                <PostCover
                  className="hidden w-28 shrink-0 sm:block sm:w-40"
                  coverKey={post.coverKey}
                  sizes="(min-width: 640px) 160px, 112px"
                  title={post.title}
                />
                <div className="flex min-w-0 flex-col gap-1">
                  <h2 className="font-heading text-lg leading-snug font-bold tracking-tight">
                    <Link
                      className={`${focusRing} hover:text-ring hover:underline`}
                      href={contentPath("/blog", post)}
                    >
                      <TitleTransition name={`post-title-${post.id}`}>
                        <span>{post.title}</span>
                      </TitleTransition>
                    </Link>
                  </h2>
                  {post.description === null ? null : (
                    <p className="text-muted-foreground text-sm">
                      {post.description}
                    </p>
                  )}
                  <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    {post.publishedAt === null ? null : (
                      <time dateTime={post.publishedAt.toISOString()}>
                        {dateFormatter.format(post.publishedAt)}
                      </time>
                    )}
                    {post.categorySlug === null ? null : (
                      <Link
                        className={compactLink}
                        href={`/blog/taxonomy/category/${encodeURIComponent(post.categorySlug)}`}
                      >
                        <Badge variant="secondary">
                          {detail.categoryNames.get(post.categorySlug) ??
                            post.categorySlug}
                        </Badge>
                      </Link>
                    )}
                    {post.tags.map((tag) => (
                      <Link
                        className={`${compactLink} hover:underline`}
                        href={`/blog/taxonomy/tag/${encodeURIComponent(tag)}`}
                        key={tag}
                      >
                        #{tag}
                      </Link>
                    ))}
                    {post.readingMinutes === null ? null : (
                      <span>{post.readingMinutes} 分钟</span>
                    )}
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}

      <Pager
        currentPage={posts.page}
        hrefFor={(target) => hrefFor(detail.kind, detail.slug, target)}
        label={`${label}「${detail.name}」分页`}
        totalPages={posts.totalPages}
      />
    </ContentFrame>
  );
};

export default TaxonomyDetailPage;
