import type { Route } from "next";
import Link from "next/link";

import { compactLink } from "@hataraku/components/compact-link";
import { Pager } from "@hataraku/components/pager";

import { AuthorByline } from "#src/components/author-byline.tsx";
import { ContentFrame } from "#src/components/content-frame.tsx";
import { contentPath } from "#src/components/content-path.ts";
import { focusRing } from "#src/components/focus-ring.ts";
import { PageHeading } from "#src/components/page-heading.tsx";
import { pageMetadata } from "#src/components/page-metadata.ts";
import { hasCover, PostCover } from "#src/components/post-cover.tsx";
import { absoluteUrl, SITE_LOCALE, siteOrigin } from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { TitleTransition } from "#src/components/title-transition.tsx";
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

  const outOfRange = result.total > 0 && page > 1;
  const filtered = category !== undefined || tag !== undefined;

  return (
    <ContentFrame>
      {collection === null ? null : <JsonLd data={collection} />}
      <PageHeading
        aside={
          <div className="flex flex-wrap items-center gap-3">
            {category === undefined && tag === undefined ? null : (
              <Link
                className={`${compactLink} text-sm hover:underline`}
                href="/blog"
              >
                清除筛选
              </Link>
            )}
            {/* eslint-disable-next-line next/no-html-link-for-pages -- a feed route is not a page */}
            <a
              className={`${compactLink} text-muted-foreground text-sm underline-offset-4 hover:underline`}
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
        <p className="text-muted-foreground border-ring/60 bg-card/70 max-w-2xl rounded-r-xl border-l-4 py-4 pr-5 pl-5 leading-relaxed">
          {outOfRange ? (
            <>
              这一页没有文章了。{" "}
              <Link
                className={`${focusRing} hover:text-ring rounded-sm underline underline-offset-4`}
                href={listHref({ category, tag })}
              >
                回到第一页
              </Link>
              。
            </>
          ) : null}
          {!outOfRange && !filtered ? "还没有公开文章。" : null}
          {!outOfRange && filtered ? (
            <>
              这个条件下没有文章。换一个筛选，或者{" "}
              <Link
                className={`${focusRing} hover:text-ring rounded-sm underline underline-offset-4`}
                href="/blog"
              >
                回到全部文章
              </Link>{" "}
              看看。
            </>
          ) : null}
        </p>
      ) : (
        <ul className="flex flex-col gap-3" data-slot="article-list">
          {result.items.map((post, index) => {
            // The newest post leads the list: one larger title and a wider cover give the eye a
            // landing point in an otherwise uniform column.
            const isLead = index === 0;
            const coveredLead = isLead && hasCover(post.coverKey);

            return (
              <li key={post.id}>
                <article
                  className={`content-row grid gap-4 p-5 wrap-anywhere sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-6 sm:p-6 ${
                    isLead ? "sm:p-7" : ""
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
                    <span className="label-chip w-fit">
                      {isLead ? "最近更新" : "文章"}
                    </span>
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
                        className={`${focusRing} rounded-sm ${
                          isLead
                            ? "font-heading text-3xl leading-tight font-bold tracking-tight sm:text-4xl"
                            : "font-heading text-2xl leading-snug font-bold tracking-tight"
                        } hover:text-ring`}
                        href={contentPath("/blog", post)}
                      >
                        <TitleTransition name={`post-title-${post.id}`}>
                          <span>{post.title}</span>
                        </TitleTransition>
                      </Link>
                      {post.description === null ? null : (
                        <p className="text-muted-foreground text-sm">
                          {post.description}
                        </p>
                      )}
                      <AuthorByline authors={post.authors} />
                      <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        {post.tags.slice(0, 3).map((slug) => (
                          <Link
                            className={`${focusRing} label-chip hover:border-border inline-flex min-h-6 max-w-full items-center`}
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

      <Pager
        currentPage={result.page}
        hrefFor={(targetPage) => listHref({ category, page: targetPage, tag })}
        label="分页"
        totalPages={result.totalPages}
      />
    </ContentFrame>
  );
};

export default ArticlePage;
