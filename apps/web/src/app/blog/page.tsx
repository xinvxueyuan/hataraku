import type { Metadata } from "next";
import Link from "next/link";

import { ContentFrame } from "#src/components/content-frame.tsx";
import { contentPath } from "#src/components/content-path.ts";
import { PageHeading } from "#src/components/page-heading.tsx";
import { PostCover } from "#src/components/post-cover.tsx";
import { serverCall } from "#src/server/query.ts";

/**
 * Article list with filtering and pagination.
 *
 * The filter lives in the URL so a filtered list is linkable, and the procedure does the filtering
 * rather than the page: `total` and `totalPages` come back from the same query, so the pager cannot
 * disagree with the rows above it.
 */

export const metadata: Metadata = {
  description: "按时间排列的全部文章。",
  title: "写作",
};

const PAGE_SIZE = 10;

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeZone: "Asia/Shanghai",
});

interface PageProps {
  searchParams: Promise<{
    category?: string;
    page?: string;
    tag?: string;
  }>;
}

const readPage = (raw: string | undefined): number => {
  const parsed = Number(raw ?? "1");

  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
};

/** A link that stays inside this route; `next/link` is typed against the route's own shape. */
type ArticleListHref = `/blog${string}`;

/** Builds a list URL that keeps the active filters. */
const listHref = (params: {
  category?: string;
  page?: number;
  tag?: string;
}): ArticleListHref => {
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

const ArticlePage = async ({ searchParams }: PageProps) => {
  const { category, page: rawPage, tag } = await searchParams;
  const page = readPage(rawPage);

  const result = await serverCall.posts.list({
    categorySlug: category,
    direction: "desc",
    orderBy: "publishedAt",
    page,
    pageSize: PAGE_SIZE,
    tagSlugs: tag === undefined ? undefined : [tag],
  });

  return (
    <ContentFrame>
      <PageHeading
        aside={
          category === undefined && tag === undefined ? undefined : (
            <Link className="text-sm hover:underline" href="/blog">
              清除筛选
            </Link>
          )
        }
        description={`共 ${result.total} 篇${
          category === undefined ? "" : `，分类：${category}`
        }${tag === undefined ? "" : `，标签：${tag}`}`}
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
                    <span>{isLead ? "最近更新" : "文章"}</span>
                  </div>
                  <div
                    className={`min-w-0 ${
                      isLead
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
                        {post.title}
                      </Link>
                      {post.description === null ? null : (
                        <p className="text-muted-foreground text-sm">
                          {post.description}
                        </p>
                      )}
                      <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        {post.tags.slice(0, 3).map((slug) => (
                          <a
                            className="max-w-full hover:underline"
                            href={listHref({ tag: slug })}
                            key={slug}
                          >
                            #{slug}
                          </a>
                        ))}
                        {post.tags.length > 3 ? (
                          <span className="shrink-0">
                            +{post.tags.length - 3}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    {isLead ? (
                      <PostCover
                        aspectClassName="aspect-4/3"
                        coverKey={post.coverKey}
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
            <a
              className="hover:underline"
              href={listHref({ category, page: page - 1, tag })}
            >
              上一页
            </a>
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
            <a
              className="hover:underline"
              href={listHref({ category, page: page + 1, tag })}
            >
              下一页
            </a>
          )}
        </nav>
      ) : null}
    </ContentFrame>
  );
};

export default ArticlePage;
