import type { Route } from "next";
import Link from "next/link";

import { focusRing } from "@hataraku/components/focus-ring";

import { ContentFrame } from "#src/components/content-frame.tsx";
import { contentPath } from "#src/components/content-path.ts";
import { PageHeading } from "#src/components/page-heading.tsx";
import { pageMetadata } from "#src/components/page-metadata.ts";
import { hasCover, PostCover } from "#src/components/post-cover.tsx";
import { PostTitleTransition } from "#src/components/post-title-transition.tsx";
import { absoluteUrl, SITE_LOCALE, siteOrigin } from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { readFilter, readPage } from "#src/lib/search-params.ts";
import type { SearchParam } from "#src/lib/search-params.ts";
import { collectionPageSchema } from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * Article list with filtering and pagination.
 *
 * The filter lives in the URL so a filtered list is linkable, and the procedure does the filtering
 * rather than the page: `total` and `totalPages` come back from the same query, so the pager cannot
 * disagree with the rows above it.
 */

export const generateMetadata = async () => {
  const metadata = await pageMetadata({
    description: "按时间排列的全部文章。",
    path: "/blog",
    title: "写作",
  });

  return metadata;
};

const PAGE_SIZE = 10;

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeZone: "Asia/Shanghai",
});

interface PageProps {
  searchParams: Promise<{
    category?: SearchParam;
    page?: SearchParam;
    tag?: SearchParam;
  }>;
}

/** Builds a list URL that keeps the active filters. */
const listHref = (params: {
  category?: string;
  page?: number;
  tag?: string;
}): Route => {
  const search = new URLSearchParams();

  if (params.category !== undefined) {
    search.set("category", params.category);
  }

  if (params.tag !== undefined) {
    search.set("tag", params.tag);
  }

  if (params.page !== undefined) {
    search.set("page", String(params.page));
  }

  const query = search.toString();

  return query.length === 0 ? "/blog" : `/blog?${query}`;
};

interface TaxonomyNames {
  categoryName?: string;
  tagName?: string;
}

const resolveTaxonomyNames = async (
  category?: string,
  tag?: string
): Promise<TaxonomyNames> => {
  if (category === undefined && tag === undefined) {
    return {};
  }

  const taxonomy = await serverCall.taxonomy.overview();

  return {
    categoryName:
      category === undefined
        ? undefined
        : (taxonomy.categories.find((entry) => entry.slug === category)?.name ??
          category),
    tagName:
      tag === undefined
        ? undefined
        : (taxonomy.tags.find((entry) => entry.slug === tag)?.name ?? tag),
  };
};

const listDescription = (
  total: number,
  { categoryName, tagName }: TaxonomyNames
): string =>
  `共 ${total} 篇${categoryName === undefined ? "" : `，分类：${categoryName}`}${
    tagName === undefined ? "" : `，标签：${tagName}`
  }`;

type PostList = Awaited<ReturnType<typeof serverCall.posts.list>>;

const collectionFor = (
  origin: string,
  result: PostList,
  page: number,
  isFiltered: boolean
): JsonLdDocument | null => {
  if (page !== 1 || isFiltered) {
    return null;
  }

  const url = absoluteUrl(origin, "/blog");

  return {
    "@context": "https://schema.org",
    "@graph": [
      collectionPageSchema({
        description: "按时间排列的全部文章。",
        items: result.items.map((post) => ({
          name: post.title,
          url: absoluteUrl(origin, contentPath("/blog", post)),
        })),
        locale: SITE_LOCALE,
        origin,
        title: "写作",
        totalItems: result.total,
        url,
      }),
    ],
  };
};

const ArticlePage = async ({ searchParams }: PageProps) => {
  const {
    category: rawCategory,
    page: rawPage,
    tag: rawTag,
  } = await searchParams;

  const category = readFilter(rawCategory);
  const page = readPage(rawPage);
  const tag = readFilter(rawTag);

  const result = await serverCall.posts.list({
    categorySlug: category,
    direction: "desc",
    orderBy: "publishedAt",
    page,
    pageSize: PAGE_SIZE,
    tagSlugs: tag === undefined ? undefined : [tag],
  });

  const names = await resolveTaxonomyNames(category, tag);
  const description = listDescription(result.total, names);

  const origin = await siteOrigin();

  const collection = collectionFor(
    origin,
    result,
    page,
    category !== undefined || tag !== undefined
  );

  return (
    <ContentFrame>
      {collection === null ? null : <JsonLd data={collection} />}
      <PageHeading
        aside={
          <div className="flex flex-wrap items-center gap-3">
            {category === undefined && tag === undefined ? null : (
              <Link className="text-sm hover:underline" href="/blog">
                清除筛选
              </Link>
            )}
            {/* eslint-disable-next-line next/no-html-link-for-pages -- a feed route is not a page */}
            <a
              className={`${focusRing} text-muted-foreground text-sm underline-offset-4 hover:underline`}
              href="/rss.xml"
            >
              RSS 订阅
            </a>
          </div>
        }
        description={description}
        title="写作"
      />

      {result.items.length === 0 ? (
        <p className="text-muted-foreground max-w-2xl border-l-2 pl-5 leading-relaxed">
          这个条件下没有文章。换一个筛选，或者回到全部文章看看。
        </p>
      ) : (
        <ul data-slot="article-list">
          {result.items.map((post, index) => {
            // The newest post leads the list: one larger title and a wider cover give the eye a
            // landing point in an otherwise uniform column.
            const isLead = index === 0;
            const coveredLead = isLead && hasCover(post.coverKey);

            return (
              <li className="border-t" key={post.id}>
                <article
                  className={`grid gap-4 py-7 wrap-anywhere sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-6 ${
                    isLead ? "sm:py-9" : ""
                  }`}
                >
                  <div className="text-muted-foreground flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs sm:flex-col sm:items-start">
                    {post.publishedAt === null ? null : (
                      <time
                        className="tabular-nums"
                        dateTime={post.publishedAt.toISOString()}
                      >
                        {dateFormatter.format(post.publishedAt)}
                      </time>
                    )}
                    {post.readingMinutes === null ? null : (
                      <span className="tabular-nums">
                        {post.readingMinutes} 分钟
                      </span>
                    )}
                    <span>{isLead ? "最近更新" : "文章"}</span>
                  </div>
                  <div
                    className={`min-w-0 ${
                      coveredLead
                        ? "grid gap-5 md:grid-cols-[minmax(0,1fr)_14rem] md:items-start"
                        : ""
                    }`}
                  >
                    <div className="flex min-w-0 flex-col gap-3">
                      <Link
                        className={`${
                          isLead
                            ? "font-heading text-4xl leading-tight font-semibold tracking-tight"
                            : "font-heading text-2xl leading-snug font-semibold tracking-tight"
                        } hover:text-primary`}
                        href={contentPath("/blog", post)}
                      >
                        <PostTitleTransition postId={post.id}>
                          <span>{post.title}</span>
                        </PostTitleTransition>
                      </Link>
                      {post.description === null ? null : (
                        <p className="text-muted-foreground text-sm">
                          {post.description}
                        </p>
                      )}
                      <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        {post.tags.slice(0, 3).map((slug) => (
                          <Link
                            className="max-w-full hover:underline"
                            href={listHref({ category, tag: slug })}
                            key={slug}
                          >
                            #{slug}
                          </Link>
                        ))}
                        {post.tags.length > 3 ? (
                          <span className="shrink-0">
                            +{post.tags.length - 3}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    {coveredLead ? (
                      <PostCover
                        aspectClassName="aspect-4/3"
                        coverKey={post.coverKey}
                        preload
                        sizes="(min-width: 768px) 224px, 100vw"
                        title={post.title}
                      />
                    ) : null}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      {result.totalPages > 1 ? (
        <nav
          aria-label="分页"
          className="flex items-center justify-between border-t pt-4 text-sm"
        >
          {page <= 1 ? (
            <span
              aria-disabled="true"
              className="text-muted-foreground/60 pointer-events-none cursor-not-allowed opacity-30 select-none"
            >
              上一页
            </span>
          ) : (
            <Link
              className="hover:underline"
              href={listHref({ category, page: page - 1, tag })}
            >
              上一页
            </Link>
          )}
          <span className="text-muted-foreground">
            第 {result.page} / {result.totalPages} 页
          </span>
          {page >= result.totalPages ? (
            <span
              aria-disabled="true"
              className="text-muted-foreground/60 pointer-events-none cursor-not-allowed opacity-30 select-none"
            >
              下一页
            </span>
          ) : (
            <Link
              className="hover:underline"
              href={listHref({ category, page: page + 1, tag })}
            >
              下一页
            </Link>
          )}
        </nav>
      ) : null}
    </ContentFrame>
  );
};

export default ArticlePage;
